DROP INDEX "memberships_user";--> statement-breakpoint
CREATE UNIQUE INDEX "memberships_one_org_per_user" ON "memberships" USING btree ("user_id");