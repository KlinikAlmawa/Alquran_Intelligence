import { eq } from 'drizzle-orm';
import { db, withDbRetry } from './index.ts';
import { users } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string, displayName?: string | null) {
  return withDbRetry(async () => {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const current = existing[0];
      const nextDisplayName = displayName ?? current.displayName;
      if (current.email === email && current.displayName === nextDisplayName) {
        return current;
      }
      const updated = await db
        .update(users)
        .set({
          email,
          displayName: nextDisplayName,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    // Check if this is the first user in the database -> grant super_admin for editorial demonstration, else researcher
    const allUsers = await db.select({ id: users.id }).from(users).limit(1);
    const defaultRole = allUsers.length === 0 ? 'super_admin' : 'researcher';

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? email.split('@')[0],
        role: defaultRole,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: displayName ?? email.split('@')[0],
          updatedAt: new Date(),
        },
      })
      .returning();

    return inserted[0];
  }, 'getOrCreateUser');
}

