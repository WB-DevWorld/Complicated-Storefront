-- A change of the account that a store's money goes to is told to its owners. This area only adds messages.
grant usage on schema messages to backend_receiving;
grant execute on function messages.add_mail(text, text, text, text, text) to backend_receiving;
