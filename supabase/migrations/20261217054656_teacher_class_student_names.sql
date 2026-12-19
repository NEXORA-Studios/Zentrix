-- Teachers can read only the identity and display name of students currently enrolled
-- in classes assigned to them. The class_memberships lookup is indexed by student_id.
create policy profiles_read_students_in_taught_classes on public.profiles
for select to authenticated
using (
    exists (
        select 1
        from public.class_memberships membership
        where membership.student_id = profiles.user_id
          and membership.removed_at is null
          and private.has_class_role(membership.class_id, 'teacher'::public.app_role)
    )
);

-- Keep student usernames and account metadata private from other authenticated users.
-- Teacher API routes only need the profile id and display name for roster/submission labels.
revoke select (username, role, status, created_at, updated_at) on public.profiles from authenticated;
grant select (user_id, display_name) on public.profiles to authenticated;
