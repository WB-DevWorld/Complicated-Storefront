-- `sellers` tells customers and sellers about a dispute. It can add a letter, ask what became of it, and have one sent again.
grant usage on schema messages to backend_sellers;
grant execute on function messages.add_mail(text, text, text, text, text), messages.mail_states(text[]), messages.let_go(text) to backend_sellers;
