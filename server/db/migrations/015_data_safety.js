// server/db/migrations/015_data_safety.js
//
// Three protections, all safe to run more than once:
//
// 1. NO DOUBLE-BOOKING. Adds a hidden column `active_slot` that equals the
//    appointment time, except it is empty for cancelled appointments, and
//    puts a UNIQUE rule on (doctor_id, active_slot). Two live appointments
//    for the same doctor at the same time are now impossible, but a
//    cancelled slot can be booked again (empty values never clash).
//
// 2. KEEP HISTORY INSTEAD OF ERASING IT.
//    - order_items.medicine_id  -> SET NULL (the item keeps its own saved
//      name and price, so deleting a medicine no longer empties old orders)
//    - lab_bookings.test_id     -> SET NULL (same reason)
//    - appointments.doctor_id   -> RESTRICT (a doctor with bookings can't be
//      deleted, which protects patients' paid bookings)
//    - prescriptions.doctor_id  -> RESTRICT (protects medical records)
//
// 3. Removes the leftover `xyz` test table from migration 015.

async function columnExists(pool, table, column) {
    const [rows] = await pool.query(
        `SELECT 1 FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
        [table, column]
    );
    return rows.length > 0;
}

async function getForeignKey(pool, table, column, refTable) {
    const [rows] = await pool.query(
        `SELECT k.CONSTRAINT_NAME AS name, r.DELETE_RULE AS deleteRule
         FROM information_schema.KEY_COLUMN_USAGE k
         JOIN information_schema.REFERENTIAL_CONSTRAINTS r
           ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA
          AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
          AND r.TABLE_NAME = k.TABLE_NAME
         WHERE k.TABLE_SCHEMA = DATABASE()
           AND k.TABLE_NAME = ?
           AND k.COLUMN_NAME = ?
           AND k.REFERENCED_TABLE_NAME = ?
         LIMIT 1`,
        [table, column, refTable]
    );
    return rows[0];
}

// Replaces one foreign key with the same key but a different ON DELETE rule.
// Skips quietly if it already has the wanted rule.
async function setForeignKey(pool, { table, column, refTable, refColumn, onDelete, newName, makeNullable = false }) {
    const existing = await getForeignKey(pool, table, column, refTable);
    if (existing && existing.deleteRule === onDelete) {
        console.log(`  ${table}.${column} already ON DELETE ${onDelete} — skipping`);
        return;
    }
    if (existing) {
        await pool.query(`ALTER TABLE \`${table}\` DROP FOREIGN KEY \`${existing.name}\``);
    }
    if (makeNullable) {
        await pool.query(`ALTER TABLE \`${table}\` MODIFY \`${column}\` INT NULL`);
    }
    await pool.query(
        `ALTER TABLE \`${table}\`
         ADD CONSTRAINT \`${newName}\`
         FOREIGN KEY (\`${column}\`) REFERENCES \`${refTable}\`(\`${refColumn}\`)
         ON DELETE ${onDelete}`
    );
    console.log(`  ${table}.${column} is now ON DELETE ${onDelete}`);
}

async function up(pool) {
    // ---- 1. No double-booking ----
    if (await columnExists(pool, 'appointments', 'active_slot')) {
        console.log('  appointments.active_slot already exists — skipping');
    } else {
        // The unique rule would fail if duplicates already exist, so look
        // first and give a readable message instead of a database error.
        const [dupes] = await pool.query(
            `SELECT doctor_id, scheduled_at, COUNT(*) AS bookings
             FROM appointments
             WHERE status != 'cancelled'
             GROUP BY doctor_id, scheduled_at
             HAVING bookings > 1`
        );
        if (dupes.length > 0) {
            const list = dupes
                .map((d) => `doctor ${d.doctor_id} at ${d.scheduled_at} (${d.bookings} bookings)`)
                .join('; ');
            throw new Error(
                'Cannot add the no-double-booking rule: these time slots are already double-booked. ' +
                'Cancel or move the extra appointments, then run the migration again. ' + list
            );
        }

        await pool.query(`
            ALTER TABLE appointments
            ADD COLUMN active_slot DATETIME
                GENERATED ALWAYS AS (IF(status = 'cancelled', NULL, scheduled_at)) STORED,
            ADD UNIQUE KEY uniq_doctor_active_slot (doctor_id, active_slot);
        `);
        console.log('  added appointments.active_slot + unique rule');
    }

    // ---- 2. Keep history instead of erasing it ----
    await setForeignKey(pool, {
        table: 'order_items', column: 'medicine_id',
        refTable: 'medicines', refColumn: 'medicine_id',
        onDelete: 'SET NULL', newName: 'fk_order_items_medicine', makeNullable: true,
    });
    await setForeignKey(pool, {
        table: 'lab_bookings', column: 'test_id',
        refTable: 'lab_tests', refColumn: 'test_id',
        onDelete: 'SET NULL', newName: 'fk_lab_bookings_test', makeNullable: true,
    });
    await setForeignKey(pool, {
        table: 'appointments', column: 'doctor_id',
        refTable: 'users', refColumn: 'user_id',
        onDelete: 'RESTRICT', newName: 'fk_appointments_doctor',
    });
    await setForeignKey(pool, {
        table: 'prescriptions', column: 'doctor_id',
        refTable: 'users', refColumn: 'user_id',
        onDelete: 'RESTRICT', newName: 'fk_prescriptions_doctor',
    });

    // ---- 3. Junk table from migration 015 ----
    await pool.query('DROP TABLE IF EXISTS xyz');
}

async function down(pool) {
    if (await columnExists(pool, 'appointments', 'active_slot')) {
        await pool.query('ALTER TABLE appointments DROP INDEX uniq_doctor_active_slot, DROP COLUMN active_slot');
    }
    await setForeignKey(pool, {
        table: 'order_items', column: 'medicine_id',
        refTable: 'medicines', refColumn: 'medicine_id',
        onDelete: 'CASCADE', newName: 'fk_order_items_medicine',
    });
    await setForeignKey(pool, {
        table: 'lab_bookings', column: 'test_id',
        refTable: 'lab_tests', refColumn: 'test_id',
        onDelete: 'CASCADE', newName: 'fk_lab_bookings_test',
    });
    await setForeignKey(pool, {
        table: 'appointments', column: 'doctor_id',
        refTable: 'users', refColumn: 'user_id',
        onDelete: 'CASCADE', newName: 'fk_appointments_doctor',
    });
    await setForeignKey(pool, {
        table: 'prescriptions', column: 'doctor_id',
        refTable: 'users', refColumn: 'user_id',
        onDelete: 'CASCADE', newName: 'fk_prescriptions_doctor',
    });
}

module.exports = { up, down };