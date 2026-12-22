-- Run only in a fresh development project after signing up a dedicated demo account.
-- Replace the UUID below with the demo user's auth ID. Never use a real ledger.
do $$
declare
  demo_user uuid := '00000000-0000-0000-0000-000000000001';
  demo_year int := 2026;
  source_id int;
  first_day date := make_date(demo_year, 1, 1);
begin
  perform 1 from public.profiles where id = demo_user for update;
  if not found then raise exception 'Create the demo account first'; end if;
  if exists (select from public.transactions where user_id = demo_user) then
    raise exception 'Demo ledger must be empty';
  end if;

  insert into public.payment_sources(user_id,name,type)
    values (demo_user,'GPay','upi') returning id into source_id;

  -- Eight purchases per day. Hashing the event number keeps repeat runs stable.
  with events as (
    select first_day + (n / 8) as day, n,
      ('x'||substr(md5(n::text),1,7))::bit(28)::int as r
    from generate_series(0, (make_date(demo_year+1,1,1)-first_day)*8-1) as n
  ), merchants as (
    select * from (values
      (0,'Swiggy','Food & Dining',90,350), (1,'Uber','Transport',50,300),
      (2,'Chai Point','Food & Dining',20,80), (3,'DMart','Groceries',80,650),
      (4,'Amazon','Shopping',150,1800), (5,'Metro','Transport',15,50),
      (6,'Apollo Pharmacy','Health',60,400), (7,'Zepto','Groceries',60,300),
      (8,'Zomato','Food & Dining',90,350), (9,'Local Kirana','Groceries',20,120),
      (10,'PVR','Entertainment',150,500), (11,'Rapido','Transport',30,160)
    ) m(idx,merchant,category,minimum,spread)
  )
  insert into public.transactions(user_id,amount,type,category_id,payment_source_id,
                                  merchant,raw_description,date,transaction_at)
  select demo_user, minimum + (r/12 % (spread*100))/100.0, 'debit', c.id, source_id,
         m.merchant, 'UPI/'||upper(m.merchant)||'/DEMO'||n, day,
         (day + time '07:00' + ((n%8)*120 + r%120)*interval '1 minute') at time zone 'Asia/Kolkata'
  from events join merchants m on m.idx = r%12 join public.categories c on c.name=m.category;

  insert into public.transactions(user_id,amount,type,category_id,merchant,date,is_recurring)
  select demo_user, amount, kind, c.id, merchant, month_start::date + offset_days, true
  from generate_series(first_day::timestamp,first_day+interval '11 months',interval '1 month') month_start
  cross join (values ('Salary','credit',95000,'Income / Allowance',0), ('Rent','debit',18000,'Utilities',2),
                     ('Netflix','debit',499,'Subscriptions',8), ('Jio','debit',399,'Utilities',14)
             ) recurring(merchant,kind,amount,category,offset_days)
  join public.categories c on c.name=category;

  insert into public.budgets(user_id,category_id,amount,month)
  select demo_user,c.id,amount,month_start::date
  from generate_series(first_day::timestamp,first_day+interval '11 months',interval '1 month') month_start
  cross join (values ('Food & Dining',10000),('Shopping',15000),('Transport',7000)) b(category,amount)
  join public.categories c on c.name=category;
end $$;
