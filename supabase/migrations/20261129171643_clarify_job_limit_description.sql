-- The ceiling is enforced now, so its description must say so.
update public.runtime_settings
set description = 'Maximum concurrent jobs across one-shot runs and automated tests; enforced at claim time, tests keep a sub-cap of 3'
where setting_key = 'execution.concurrent_job_limit';
