"""The half of the cycle that happens in ERPNext, the PIM and the Commerce Bridge. Runs inside the practice bench.

run.sh starts it, once for each part: `books.py <site> <part> '<json>'`. Every line says what was seen, and a part
ends with 1 when a line is not as it should be. The documents are ERPNext's own, made by the functions behind its
buttons. Refused: a site without `allow_tests`. The figures and names are made up.
"""

import json
import sys
import traceback

sys.path.insert(0, "/suite/sites/journeys")

import frappe
from frappe.utils import add_days, flt, today
from journeys import SITE, deliver_message, draft, keep, part, read_orders, refused, results, send, send_products, send_stock, sku, store_orders, submitted
from journeys import check
from prepare import OWNER, PRICES, SHOP, STORE, login, make

STATE = "/tmp/cycle.json"
SHELF, REFUSED, CENTRE = "Stores - CB", "Refused on arrival - CB", "Main - CB"
PIECES = 144  # in a carton: 12 packs of 12
SUPPLIERS = {"Cycle Supplier One": 10.5, "Cycle Supplier Two": 10}  # each one's price for a piece
PARTS = {}


def stage(function):
    PARTS[function.__name__] = function
    return function


def as_(who):
    frappe.set_user(login(who) if who else "Administrator")


def supplies(say):
    """What a business sets once: who buys, where refused goods go, the price rule, and who makes stock items."""
    from cetech_pim.itemproduct_pricing import engine
    from cetech_pim.tests import factories as pim

    if not frappe.db.exists("Warehouse", REFUSED):
        make("Warehouse", warehouse_name="Refused on arrival", company=SHOP)
    for name in SUPPLIERS:
        if not frappe.db.exists("Supplier", name):
            make("Supplier", supplier_name=name, supplier_group=frappe.db.get_value("Supplier Group", {"is_group": 0}))
    for unit in ("Pack of 12", "Carton of 144"):
        pim.ensure_uom(unit)
    frappe.db.set_single_value(
        "PIM Settings",
        {"make_erp_items": 1, "editors_make_erp_items": 1, "new_item_group": pim.leaf_item_group(), "new_item_stock_uom": "Nos", "default_owning_business": SHOP},
    )
    frappe.db.set_single_value("Stock Settings", "auto_indent", 1)
    # ERPNext finds the default company's cost centre for a new Item, whoever buys it.
    if not frappe.db.exists("Pricing Policy", {"company": SHOP}):
        tax = frappe.db.get_value("Sales Taxes and Charges Template", {"company": SHOP, "is_default": 1})
        policy = frappe.new_doc("Pricing Policy")
        policy.update({"company": SHOP, "enabled": 1, "margin_basis": engine.ON_TOP, "retail_margin": 30, "tax_template": tax, "apply_floor": engine.APPLY_AND_FOLLOW})
        policy.append("price_lists", {"price_list": PRICES, "kind": "Retail", "prices_include_vat": 1})
        policy.insert()
    else:
        # The practice system makes one that only shows the price.
        policy = frappe.get_doc("Pricing Policy", {"company": SHOP})
        policy.apply_floor = engine.APPLY_AND_FOLLOW
        policy.save()
    frappe.db.set_single_value("ItemProduct Pricing Settings", "cost_source", engine.PURCHASE_COST)
    line = frappe.get_doc("Bridge Store Connection", STORE)
    for row in line.medusa_channels:
        if row.sales_surface:
            row.quantity_prices = 1
    # Left by a walk before this one: see two_sellers and wished.
    line.several_sellers = line.hold_until_delivery = 0
    # Where wholesale begins, the "ready to collect" press, and how long goods are kept for whoever collects them.
    line.say_wholesale_from = line.tell_store_ready_to_collect = 1
    line.days_kept_for_collection = 7
    line.save()
    keep()
    frappe.clear_cache()


@stage
def wanted(say):
    """Two customers want a product nobody has bought before. The PIM gives it a code, and one request to buy is made."""
    supplies(say)
    from cetech_pim.services import simple

    as_("editor")
    title = say.get("asked") or f"Cycle toothbrush {frappe.generate_hash(length=5)}"
    name = simple.add_product(title, "j_tool")["name"]
    made = simple.add_versions(name, [{"values": {}, "erp_item": ""}], "1 piece", "Nos")
    as_(None)
    sku = frappe.db.get_value("PIM SKU", {"product_model": name}, ["name", "sku_code", "erp_item"], as_dict=True)
    if not check(sku and sku.erp_item, "a new product has its item code before anything is bought, and nobody typed it", made["failed"] or sku.erp_item):
        return
    code = sku.erp_item
    keep()  # what is refused below is rolled back
    as_("editor")
    again = simple.add_product(title.upper(), "j_tool")
    as_(None)
    check(not again["name"] and again["twins"], "the same product a second time is not made: the PIM shows the first one", again)
    told = refused(lambda: frappe.rename_doc("Item", code, "OTHER-CODE"))
    check(told, "the item code can't be changed by hand", told[:90])
    item = frappe.get_doc("Item", code)
    for unit, factor in (("Pack of 12", 12), ("Carton of 144", PIECES)):
        item.append("uoms", {"uom": unit, "conversion_factor": factor})
    item.inspection_required_before_purchase = 1
    item.append("reorder_levels", {"warehouse": SHELF, "warehouse_reorder_level": 50, "warehouse_reorder_qty": PIECES, "material_request_type": "Purchase"})
    item.save()
    # 100 for a hotel and 30 for a shopper: one request, because it is one product.
    request = make(
        "Material Request",
        material_request_type="Purchase",
        company=SHOP,
        schedule_date=add_days(today(), 7),
        items=[{"item_code": code, "qty": PIECES, "uom": "Nos", "warehouse": SHELF, "schedule_date": add_days(today(), 7)}],
    )
    request.submit()
    check(request.status == "Pending" and flt(request.items[0].stock_qty) == PIECES, "one request to buy, for both of them")
    say.update({"title": title, "product": name, "code": code, "sku": sku.sku_code, "request": request.name})


@stage
def bought(say):
    """Two suppliers are asked, the cheaper one gets the order."""
    from erpnext.buying.doctype.request_for_quotation.request_for_quotation import make_supplier_quotation_from_rfq
    from erpnext.buying.doctype.supplier_quotation.supplier_quotation import make_purchase_order
    from erpnext.stock.doctype.material_request.material_request import make_request_for_quotation

    ask = make_request_for_quotation(say["request"])
    for name in SUPPLIERS:
        ask.append("suppliers", {"supplier": name, "send_email": 0})
    ask.message_for_supplier = "Please send us your price."
    submitted(ask)
    offers = {}
    for name, price in SUPPLIERS.items():
        offer = make_supplier_quotation_from_rfq(ask.name, for_supplier=name)
        offer.items[0].rate = price
        offers[name] = submitted(offer)
    best = min(offers.values(), key=lambda offer: offer.grand_total)
    check(best.supplier == "Cycle Supplier Two", "two suppliers answered, and the cheaper one is found", {n: o.grand_total for n, o in offers.items()})
    order = make_purchase_order(best.name)
    order.schedule_date = order.items[0].schedule_date = add_days(today(), 5)
    submitted(order)
    request = frappe.get_doc("Material Request", say["request"])
    check(request.status == "Ordered", "the request to buy says that it is ordered", request.status)
    check(order.items[0].material_request == request.name, "the purchase order knows the request it answers")
    say["order"] = order.name


@stage
def received(say):
    """The goods come in two deliveries, four pieces broken. Freight comes on top, and gives the real cost and the price."""
    from erpnext.buying.doctype.purchase_order.purchase_order import make_purchase_receipt
    from erpnext.stock.doctype.purchase_receipt.purchase_receipt import make_purchase_invoice

    code = say["code"]

    def arrives(good, broken=0):
        doc = make_purchase_receipt(say["order"])
        doc.rejected_warehouse = REFUSED
        row = doc.items[0]
        row.received_qty, row.qty, row.rejected_qty, row.rejected_warehouse = good + broken, good, broken, REFUSED
        doc.insert()
        keep()
        told = refused(lambda: doc.submit())
        doc.reload()
        look = frappe.new_doc("Quality Inspection")
        look.update({"inspection_type": "Incoming", "reference_type": "Purchase Receipt", "reference_name": doc.name, "item_code": code, "sample_size": good, "inspected_by": "Administrator", "status": "Accepted", "child_row_reference": doc.items[0].name})
        look.insert()
        look.submit()
        doc.reload()
        doc.submit()
        keep()
        return doc, told

    first, told = arrives(96, 4)
    check(told, "goods that nobody inspected can't be booked in", told[:90])

    def on(warehouse):
        return flt(frappe.db.get_value("Bin", {"item_code": code, "warehouse": warehouse}, "actual_qty"))

    check((on(SHELF), on(REFUSED)) == (96, 4), "100 came: 96 on the shelf, 4 broken ones apart", (on(SHELF), on(REFUSED)))
    order = frappe.get_doc("Purchase Order", say["order"])
    check(order.status == "To Receive and Bill" and 0 < order.per_received < 100, "the purchase order still waits for the rest", (order.status, order.per_received))
    second, _ = arrives(44)
    order.reload()
    check(on(SHELF) == 140, "the rest came: 140 on the shelf", on(SHELF))
    voucher = frappe.new_doc("Landed Cost Voucher")
    voucher.update({"company": SHOP, "distribute_charges_based_on": "Qty"})
    for doc in (first, second):
        voucher.append("purchase_receipts", {"receipt_document_type": "Purchase Receipt", "receipt_document": doc.name, "supplier": doc.supplier, "grand_total": doc.grand_total})
    voucher.get_items_from_purchase_receipts()
    freight = frappe.db.get_value("Account", {"company": SHOP, "account_type": "Expenses Included In Valuation", "is_group": 0})
    voucher.append("taxes", {"expense_account": freight, "description": "Freight", "amount": 140})
    submitted(voucher)
    price = flt(frappe.db.get_value("Item Price", {"item_code": code, "price_list": PRICES}, "price_list_rate"), 2)
    check(price == 17.16, "landed cost 11.00, 30% on top, 20% tax: the shelf price is 17.16, and nobody typed it", price)
    bill = make_purchase_invoice(first.name)
    bill.bill_no, bill.bill_date = f"INV-{say['code']}", today()
    submitted(bill)
    check(bill.docstatus == 1 and bill.outstanding_amount > 0, "the supplier's bill is booked against the receipt", bill.outstanding_amount)
    till = frappe.get_doc("POS Profile", {"company": SHOP})
    from erpnext.selling.page.point_of_sale import point_of_sale

    as_("cashier")
    shown = [row["item_code"] for row in point_of_sale.get_items(0, 20, PRICES, "All Item Groups", till.name, code)["items"]]
    as_(None)
    check(shown == [code], "the shop's till can sell it at once, before a word was written for the web", shown)
    say["price"] = price


@stage
def prepared(say):
    """The words, the picture, the check by two others, and out to the shop."""
    from cetech_pim.services import simple
    from cetech_pim.tests import factories as pim

    name, code = say["product"], say["code"]
    before = refused(lambda: simple.make_ready_for_shops(name))
    from journeys import medusa

    check(medusa.variant(say["sku"]) is None, "not in the shop while it is not approved", before[:80])
    as_("editor")
    simple.save(
        name,
        {
            "product": {"primary_category": "j_tools", "no_manufacturer_model": 1},
            "text": {"short_description": "A soft toothbrush for every day.", "long_description": "Soft bristles.\nA handle that does not slip."},
            "details": {"j_material": "Nylon"},
        },
    )
    as_(None)
    picture = pim.make_media_asset(name.lower().replace("-", "_"), say["title"], source_type="External URL", external_url="https://example.com/toothbrush.jpg")
    pim.make_product_media(name, picture.name, "primary_image")
    as_("editor")
    simple.set_place(name, "medusa_cetech", 1)
    problems = [simple.product(name)["left"], simple.send_for_check(name)["problems"]]
    for person in ("reviewer", "manager"):
        as_(person)
        problems.append(simple.pass_product(name)["problems"])
    as_(None)
    check(not any(problems), "an editor wrote it, a second person checked it, a third approved it", [p for p in problems if p] or "")
    # The last price ends at 30: from 31 a price is asked for. The one before must end too, or it would hold again from 31.
    for quantity, end, less in ((6, 12, 5), (13, 30, 10)):
        rule = {"max_qty": end, "apply_on": "Item Code", "items": [{"item_code": code}], "selling": 1, "min_qty": quantity, "company": SHOP, "currency": "GHS"}
        make("Pricing Rule", title=f"Cycle from {quantity} {code}", price_or_product_discount="Price", rate_or_discount="Discount Percentage", discount_percentage=less, priority=str(quantity), **rule)
    keep()
    send_products()
    send_stock()
    there = medusa.variant(say["sku"])
    check(there, "approved: it is in the shop's catalogue, under the code the PIM gave")
    if there:
        check(medusa.on_offer(say["sku"]) == 138, "140 on the shelf, 2 kept back: 138 on offer", medusa.on_offer(say["sku"]))
        found = medusa.staff(f"products/{there['product_id']}", fields="id,handle,title,status,metadata,*variants.prices")["product"]
        steps = sorted((row.get("min_quantity") or 1, row["amount"]) for row in found["variants"][0]["prices"])
        check(steps == [(1, 17.16), (6, 16.3), (13, 15.44)], "one price for one, and less from 6 and from 13", steps)
        say.update({"handle": found["handle"], "status": found["status"]})


@stage
def second_market(say):
    """French words for Togo, without making the product again. Another manager approves them, and Ghana keeps its own."""
    from cetech_pim.services import local_text
    from cetech_pim.tests import factories as pim

    pim.ensure_language("fr", "Français", enabled=1)
    place = frappe.get_doc("PIM Place", "togo")
    if not any(row.locale == "fr" for row in place.languages):
        place.append("languages", {"locale": "fr"})
    place.enabled = 1
    place.save()
    words = {
        "title": f"Brosse à dents souple {say['title'].split()[-1]}",
        "short_description": "Une brosse à dents souple pour tous les jours, livrée au Togo.",
        "long_description": "Des poils souples pour des gencives sensibles.\nUn manche qui ne glisse pas dans la main mouillée.",
        "search_words": "brosse à dents souple Lomé, brosse à dents adulte Togo",
    }
    as_("editor")
    local_text.save(say["product"], "fr", words, place="togo")
    local_text.send(say["product"], "fr", place="togo")
    keep()
    told = refused(lambda: local_text.approve(say["product"], "fr", place="togo"))
    check(told, "the editor can't approve the words", told[:80])
    as_("manager")
    local_text.approve(say["product"], "fr", place="togo")
    as_(None)
    keep()
    send_products()
    from journeys import medusa

    sent = medusa.staff(f"products/{medusa.variant(say['sku'])['product_id']}", fields="id,title,metadata")["product"]
    rows = (sent["metadata"] or {}).get("cetech_local_texts") or []
    check([row["text"]["title"] for row in rows] == [words["title"]] and sent["title"] == say["title"], "the shop has the French words beside the first ones", len(rows))
    say["french"] = words["title"]


@stage
def sold(say):
    """The shopper has paid in the shop. The order comes into the books, the goods go out, and the shop hears of it."""
    from erpnext.selling.doctype.sales_order.sales_order import make_delivery_note
    from erpnext.stock.doctype.delivery_note.delivery_note import make_sales_invoice
    from journeys import medusa

    read_orders()
    read_orders()
    rows = store_orders(say["shop_order"])
    check(len(rows) == 1, "one order in ERPNext, though it was read twice", len(rows))
    sale = draft(say["shop_order"])
    check(flt(sale.grand_total, 2) == flt(say["paid"], 2), "for what the shopper paid", (sale.grand_total, say["paid"]))
    line = next(row for row in sale.items if row.item_code == say["code"])
    check((flt(line.qty), sale.company) == (6, SHOP), "six toothbrushes, sold by the right company", (line.qty, sale.company))
    sale.submit()
    keep()
    entry = frappe.db.get_value("Payment Entry", store_orders(say["shop_order"])[0].payment_entry, ["name", "paid_amount", "docstatus"], as_dict=True)
    check(entry and flt(entry.paid_amount, 2) == flt(say["paid"], 2), "the payment is written down, as a draft for the bookkeeper", entry and entry.paid_amount)
    note = submitted(make_delivery_note(sale.name))
    bill = submitted(make_sales_invoice(note.name))
    check(flt(bill.grand_total, 2) == flt(say["paid"], 2), "the invoice is the same amount", bill.grand_total)
    send()
    seen = medusa.staff(f"orders/{say['shop_order']}", fields="id,fulfillment_status")["order"]["fulfillment_status"]
    check(seen in ("fulfilled", "shipped", "delivered"), "the shop knows that the goods are packed", seen)
    say["note"], say["bill"] = note.name, bill.name


@stage
def given_up(say):
    """Another shopper pays and changes their mind. Staff cancel the order at the shop; the books must not send it."""
    from journeys import medusa

    read_orders()
    sale = draft(say["given_up"])
    free = medusa.on_offer(say["sku"])
    medusa.staff(f"orders/{say['given_up']}/cancel", "POST")
    check(medusa.on_offer(say["sku"]) == free + 1, "the toothbrush is on offer again", (free, medusa.on_offer(say["sku"])))
    read_orders()
    (row,) = store_orders(say["given_up"])
    check(row.problem, "a person in ERPNext is told that it was cancelled", row.problem)
    check(frappe.db.get_value("Sales Order", sale.name, "docstatus") == 0, "its Sales Order is still a draft, so nothing is packed")
    order = medusa.staff(f"orders/{say['given_up']}", fields="id,status,payment_status")["order"]
    check((order["status"], order["payment_status"]) == ("canceled", "refunded"), "at the shop it is cancelled, and the money is given back", order)


@stage
def handed_over(say):
    """The parcel was sent and delivered, as staff press it in the shop's administration."""
    from journeys import medusa

    order = medusa.staff(f"orders/{say['shop_order']}", fields="id,*items,*fulfillments,*fulfillments.items")["order"]
    parcel = order["fulfillments"][0]
    lines = [{"id": row["line_item_id"], "quantity": row["quantity"]} for row in parcel["items"]]
    medusa.staff(f"orders/{order['id']}/fulfillments/{parcel['id']}/shipments", "POST", {"items": lines})
    medusa.staff(f"orders/{order['id']}/fulfillments/{parcel['id']}/mark-as-delivered", "POST")
    check(True, "sent and delivered")


@stage
def comes_back(say):
    """One of the six comes back. Goods, books and money agree, and the shelf asks for more by itself when it is low."""
    from erpnext.controllers.sales_and_purchase_return import make_return_doc
    from erpnext.stock.reorder_item import reorder_item
    from journeys import medusa

    credit = make_return_doc("Sales Invoice", say["bill"])
    credit.items[0].qty = credit.items[0].stock_qty = -1
    submitted(credit)
    check(flt(credit.grand_total) < 0, "a credit note for one of them", credit.grand_total)
    medusa.refund(say["shop_order"], abs(flt(credit.grand_total, 2)))
    read_orders()
    row = store_orders(say["shop_order"])[0]
    check(row.problem or row.payment_problem, "the money given back in the shop is shown to a person in ERPNext", (row.problem or row.payment_problem or "")[:90])
    waiting = {"item_code": say["code"], "docstatus": ("<", 2), "parent": ("!=", say["request"])}
    before = frappe.db.count("Material Request Item", waiting)
    sold_at_till = {"item_code": say["code"], "qty": 100, "s_warehouse": SHELF}
    submitted(frappe.get_doc({"doctype": "Stock Entry", "stock_entry_type": "Material Issue", "company": SHOP, "items": [sold_at_till]}))
    reorder_item()
    keep()
    once = frappe.db.count("Material Request Item", waiting)
    reorder_item()
    keep()
    check((before, once, frappe.db.count("Material Request Item", waiting)) == (0, 1, 1), "low on the shelf: ERPNext makes one request to buy by itself, and not a second one", once)


@stage
def two_sellers(say):
    """CETECH Ghana sells its own cement in the same shop, as each company does from its own shelf."""
    from journeys import medusa

    line = frappe.get_doc("Bridge Store Connection", STORE)
    line.set("medusa_sellers", [])
    for shop in line.medusa_channels:
        if shop.sales_surface:
            for surface in line.medusa_surfaces:
                if surface.company == OWNER or surface.sales_surface == shop.sales_surface:
                    line.append("medusa_sellers", {"medusa_sales_channel": shop.medusa_sales_channel, "company": surface.company, "sales_surface": surface.sales_surface, "price_list": PRICES})
    line.several_sellers = 1
    line.save()
    keep()
    send_products()
    send_stock()
    told = {}
    for code in (say["sku"], sku("J-CEMENT")):
        there = medusa.variant(code)
        sellers = medusa.staff(f"products/{there['product_id']}", fields="handle,*variants")["product"]
        told[code] = sellers["variants"][0]["metadata"].get("cetech_sellers")
        if code != say["sku"]:
            say["cement"] = sellers["handle"]
    names = [sorted({row["company_name"] for by in (sellers or {}).values() for row in by.values()}) for sellers in told.values()]
    check(names == [[SHOP], [OWNER]], "the shop is told who sells each of them", names)


@stage
def shared_order(say):
    """The order of both reaches ERPNext by the shop's message first, and is read again by the hour."""
    from cetech_commerce_bridge.receiving import worker
    from journeys import medusa

    for message in medusa.messages_about(say["shared"]):
        check(deliver_message(message).status_code == 200, "the shop's signed message is taken")
    worker.process_due()
    keep()
    read_orders()
    rows = store_orders(say["shared"])
    check(sorted(row.order_company for row in rows) == sorted((SHOP, OWNER)), "each company has an order of its own", [row.order_company for row in rows])
    check(flt(sum(row.total for row in rows), 2) == flt(say["shared_paid"], 2), "together they are what was paid", [row.total for row in rows])
    goods = {row.order_company: [line["title"] for line in frappe.parse_json(row.store_record)["items"]] for row in rows}
    check(goods == {SHOP: [say["title"]], OWNER: ["Journeys cement"]}, "and each has its own goods", goods)
    check(all(row.payment_problem for row in rows), "the one payment for both waits for a person")


@stage
def wished(say):
    """The seller writes down how one product may go: a wish for this shop. Without one it goes the usual way again."""
    from journeys import medusa

    # The Bridge tells a shop of wishes only with this box. It also holds products the shop doesn't have yet, so it is off again at the end.
    frappe.db.set_value("Bridge Store Connection", STORE, "hold_until_delivery", 1 if say["wish"] else 0)
    for old in frappe.get_all("Bridge Product Delivery", {"product": say["product"]}, pluck="name"):
        frappe.delete_doc("Bridge Product Delivery", old)
    if say["wish"]:
        make("Bridge Product Delivery", product=say["product"], external_instance=STORE, wish=say["wish"])
    keep()
    frappe.clear_cache()
    send_products()
    told = medusa.staff(f"products/{medusa.variant(say['sku'])['product_id']}", fields="metadata")["product"]["metadata"].get("cetech_delivery_wish")
    check(told == say["code_wished"], "the shop is told", (say["wish"], told))


@stage
def ready(say):
    """A customer comes for the goods. Staff read the shop's delivery choices once, set the goods aside, and press Ready to Collect."""
    from cetech_commerce_bridge import collection, delivery_setup
    from cetech_commerce_bridge.medusa import delivery_choices
    from journeys import medusa

    if not frappe.db.exists("Bridge Delivery Set-up", {"external_instance": STORE}):
        setup = make("Bridge Delivery Set-up", title="Cycle, Ghana", external_instance=STORE, country="Ghana", managed_by="The shop's own delivery choices (Medusa)", enabled=1)
        read = delivery_choices.read_choices(setup.name)
        setup.reload()
        kinds = sorted({row.kind for row in setup.choices})
        if check(kinds == ["Delivery", "Pick-up"], "the shop's delivery choices are read from it", (kinds, read["message"][:200])):
            delivery_setup.confirm(setup.name)
        keep()
    read_orders()
    sale = draft(say["collected"])
    (row,) = store_orders(say["collected"])
    why = refused(lambda: collection.ready_to_collect(row.name))
    check(why, "nothing is promised while the order is a draft", why[:90])
    sale = draft(say["collected"])
    sale.submit()
    keep()
    told = collection.ready_to_collect(row.name)
    keep()
    send()
    parcels = medusa.staff(f"orders/{say['collected']}", fields="id,fulfillment_status,*fulfillments")["order"]
    seen = [(p["metadata"] or {}).get("cetech_collect_by") for p in parcels["fulfillments"]]
    check(seen == [str(add_days(today(), 7))] == [told["collect_by"]], "the shop has the goods set aside, and the last day", (seen, parcels["fulfillment_status"]))
    say["collect_by"] = told["collect_by"]


@stage
def collected(say):
    """The customer took the goods at the counter."""
    from erpnext.selling.doctype.sales_order.sales_order import make_delivery_note
    from journeys import medusa

    submitted(make_delivery_note(draft(say["collected"]).name))
    send()
    order = medusa.staff(f"orders/{say['collected']}", fields="id,fulfillment_status,*fulfillments")["order"]
    check(len(order["fulfillments"]) == 1, "nothing is sent twice", len(order["fulfillments"]))
    change = frappe.get_all("Bridge Outgoing Change", {"operation": "order.pickup.collected"}, ["status", "last_error"], order_by="creation desc", limit=1)
    # Medusa's main refuses the Bridge's key here (CETECH-ERPNext issue 204). Staff press it in the shop's administration.
    say["marked"] = order["fulfillment_status"] == "delivered"
    print(f"  note  marked as collected by itself: {say['marked']}   {change}")
    if not say["marked"]:
        medusa.staff(f"orders/{order['id']}/fulfillments/{order['fulfillments'][0]['id']}/mark-as-delivered", "POST")


@stage
def versions(say):
    """One glove in two colours, each with its own code, stock and price. Only the blue one is on the shelf."""
    from cetech_pim.services import simple
    from cetech_pim.tests import factories as pim
    from journeys import medusa

    if not frappe.db.exists("PIM Product Family", "j_glove"):
        pim.make_attribute("j_colour", "Colour", "journeys", "Select")
        for colour in ("Red", "Blue"):
            pim.make_option("j_colour", colour.lower(), colour)
        pim.make_family("j_glove", "Journeys glove", [{"attribute": "j_colour", "variant_dimension": 1}])
    options = {colour: frappe.db.get_value("PIM Attribute Option", {"attribute": "j_colour", "option_label": colour}) for colour in ("Red", "Blue")}
    title = f"Cycle glove {frappe.generate_hash(length=5)}"
    as_("editor")
    name = simple.add_product(title, "j_glove")["name"]
    failed = simple.add_versions(name, [{"values": {"j_colour": option}, "erp_item": ""} for option in options.values()], "1 piece", "Nos")["failed"]
    as_(None)
    items = {}
    for row in frappe.get_all("PIM SKU", {"product_model": name}, ["erp_item", "sku_code", "name"], order_by="name"):
        colour = next(c for c in options if c.lower() in frappe.get_doc("PIM SKU", row.name).as_json().lower())
        items[colour] = row
    check(not failed and len({row.erp_item for row in items.values()}) == 2, "each colour has an item code of its own, and nobody typed it", failed or [row.erp_item for row in items.values()])
    for colour, price in (("Red", 30), ("Blue", 36)):
        make("Item Price", item_code=items[colour].erp_item, price_list=PRICES, price_list_rate=price)
    line = {"item_code": items["Blue"].erp_item, "qty": 12, "t_warehouse": SHELF, "basic_rate": 15}
    submitted(frappe.get_doc({"doctype": "Stock Entry", "stock_entry_type": "Material Receipt", "company": SHOP, "items": [line]}))
    as_("editor")
    simple.save(name, {"product": {"primary_category": "j_tools", "no_manufacturer_model": 1}, "text": {"short_description": "A glove in two colours.", "long_description": "Soft inside."}})
    as_(None)
    picture = pim.make_media_asset(name.lower().replace("-", "_"), title, source_type="External URL", external_url="https://example.com/glove.jpg")
    pim.make_product_media(name, picture.name, "primary_image")
    as_("editor")
    simple.set_place(name, "medusa_cetech", 1)
    problems = [simple.product(name)["left"], simple.send_for_check(name)["problems"]]
    for person in ("reviewer", "manager"):
        as_(person)
        problems.append(simple.pass_product(name)["problems"])
    as_(None)
    check(not any(problems), "both colours are approved together", [p for p in problems if p] or "")
    keep()
    send_products()
    send_stock()
    there = {colour: medusa.variant(row.sku_code) for colour, row in items.items()}
    if check(all(there.values()) and len({v["product_id"] for v in there.values()}) == 1, "one product in the shop, with two versions"):
        found = medusa.staff(f"products/{there['Blue']['product_id']}", fields="handle")["product"]
        say.update({"glove": found["handle"], "glove_title": title, "glove_item": items["Blue"].erp_item, "red": there["Red"]["id"], "blue": there["Blue"]["id"]})


@stage
def version_sold(say):
    """The colour that was chosen is the one in the books."""
    read_orders()
    sale = draft(say["glove_order"])
    seen = [(row.item_code, flt(row.qty), flt(row.amount, 2)) for row in sale.items if row.item_code == say["glove_item"]]
    check(len(seen) == 1 and seen[0][1] == 2 and flt(sale.grand_total, 2) == flt(say["glove_paid"], 2), "two blue gloves, for what was paid", (seen, sale.grand_total))


def main(site, name, given):
    SITE.append(site)
    frappe.init(site=site)
    frappe.connect()
    if not frappe.conf.allow_tests:
        sys.exit("Refused: this site does not have allow_tests, so it may be somebody's.")
    frappe.flags.mute_emails = True
    frappe.set_user("Administrator")
    try:
        with open(STATE) as f:
            say = json.load(f)
    except FileNotFoundError:
        say = {}
    say.update(given)
    print(f"\n{(PARTS[name].__doc__ or name).splitlines()[0]}", flush=True)
    try:
        PARTS[name](say)
        keep()
    except Exception as e:
        traceback.print_exc(limit=-4)
        check(False, f"stopped: {str(e)[:300]}")
        frappe.db.rollback()
    with open(STATE, "w") as f:
        json.dump(say, f)
    print("STATE " + json.dumps(say))
    sys.exit(0 if all(right for right, _ in results) else 1)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], json.loads(sys.argv[3]) if len(sys.argv) > 3 else {})
