-- Whether an outside business sells what is wanted. Its goods never go to ERPNext (src/service/to-erpnext.ts).
alter table service.wants add column outside boolean not null default false;
