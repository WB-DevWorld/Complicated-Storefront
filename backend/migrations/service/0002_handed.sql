-- "handed": the area `messages` sends this email and knows how far it is. The shop's server takes only what is "waiting",
-- so whoever moves a message out of "waiting" first is the only one who sends it.
alter table service.request_messages drop constraint request_messages_mail_check;
alter table service.request_messages add constraint request_messages_mail_check check (mail in ('waiting', 'sending', 'sent', 'failed', 'handed'));
