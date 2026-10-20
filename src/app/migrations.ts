import { migrations as catalogue } from "../domains/catalogue/migrations.ts"
import { migrations as dashboards } from "../domains/dashboards/migrations.ts"
import { migrations as identity } from "../domains/identity/migrations.ts"
import { migrations as notifications } from "../domains/notifications/migrations.ts"
import { migrations as tracking } from "../domains/tracking/migrations.ts"
import type { Migrations } from "../framework/Database.ts"
import { migrations as framework } from "../framework/migrations.ts"

export const migrations: Migrations = {
  ...framework,
  ...identity,
  ...catalogue,
  ...tracking,
  ...dashboards,
  ...notifications
}
