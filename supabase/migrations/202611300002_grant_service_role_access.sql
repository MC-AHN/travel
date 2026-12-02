GRANT USAGE ON SCHEMA public TO service_role;

GRANT ALL PRIVILEGES ON TABLE
  public.admin_users,
  public.admin_sessions,
  public.registration_drafts,
  public.registration_status_history,
  public.site_packages,
  public.site_content,
  public.site_media
TO service_role;

GRANT USAGE, SELECT ON SEQUENCE public.site_packages_id_seq TO service_role;
