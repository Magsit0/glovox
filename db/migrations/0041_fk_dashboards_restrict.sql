ALTER TABLE "data"."dashboard_access_log" DROP CONSTRAINT "dashboard_access_log_dashboard_key_dashboards_key_fk";
--> statement-breakpoint
ALTER TABLE "data"."superadmin_pendings" DROP CONSTRAINT "superadmin_pendings_dashboard_key_dashboards_key_fk";
--> statement-breakpoint
ALTER TABLE "data"."user_dashboard_access" DROP CONSTRAINT "user_dashboard_access_dashboard_key_dashboards_key_fk";
--> statement-breakpoint
ALTER TABLE "data"."dashboard_access_log" ADD CONSTRAINT "dashboard_access_log_dashboard_key_dashboards_key_fk" FOREIGN KEY ("dashboard_key") REFERENCES "data"."dashboards"("key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data"."superadmin_pendings" ADD CONSTRAINT "superadmin_pendings_dashboard_key_dashboards_key_fk" FOREIGN KEY ("dashboard_key") REFERENCES "data"."dashboards"("key") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data"."user_dashboard_access" ADD CONSTRAINT "user_dashboard_access_dashboard_key_dashboards_key_fk" FOREIGN KEY ("dashboard_key") REFERENCES "data"."dashboards"("key") ON DELETE restrict ON UPDATE no action;