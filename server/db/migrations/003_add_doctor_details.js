// server/db/migrations/003_add_doctor_details.js
// Adds specialty, city, and consultation_fee to the users table, used only
// when role = 'doctor'.
// Safe to re-run: if the columns already exist, MySQL error 1060
// (ER_DUP_FIELDNAME) is caught and ignored instead of crashing the migration.
// NOTE: because ADD COLUMN in one ALTER TABLE statement is all-or-nothing,
// this only cleanly adds all three the FIRST time it ever runs against a
// given database. Running it again later to add a 4th field the same way
// would fail silently — that new field would need its own migration file.

async function up(pool) {
    try {
        await pool.query(`
            ALTER TABLE users
            ADD COLUMN specialty VARCHAR(100) NULL,
            ADD COLUMN city VARCHAR(100) NULL,
            ADD COLUMN consultation_fee DECIMAL(10,2) NULL;
        `);
    } catch (err) {
        if (err.code === 'ER_DUP_FIELDNAME') {
            console.log('specialty/city/consultation_fee columns already exist — skipping');
        } else {
            throw err;
        }
    }
}

async function down(pool) {
    await pool.query(`
        ALTER TABLE users
        DROP COLUMN specialty,
        DROP COLUMN city,
        DROP COLUMN consultation_fee;
    `);
}

module.exports = { up, down };