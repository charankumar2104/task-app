const { pool } = require("../config/db");

exports.getAll = async (req, res) => {
  try {
    const { search, status } = req.query;
    let sql = "SELECT * FROM customers";
    const params = [];
    const where = [];

    if (search) {
      where.push("(name LIKE ? OR email LIKE ? OR company LIKE ?)");
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    if (status) { where.push("status = ?"); params.push(status); }
    if (where.length) sql += " WHERE " + where.join(" AND ");
    sql += " ORDER BY created_at DESC";

    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (e) { res.status(500).json({ error: e.message }); }
};

exports.getStats = async (_req, res) => {
  try {
    const [[{ total }]]   = await pool.query("SELECT COUNT(*) total FROM customers");
    const [[{ active }]]  = await pool.query("SELECT COUNT(*) active FROM customers WHERE status='Active'");
    const [[{ leads }]]   = await pool.query("SELECT COUNT(*) leads FROM customers WHERE status='Lead'");
    const [[{ revenue }]] = await pool.query("SELECT COALESCE(SUM(deal_value),0) revenue FROM customers WHERE status='Active'");
    res.json({ total, active, leads, revenue });
  } catch (e) { res.status(500).json({ error: e.message }); }
};

exports.create = async (req, res) => {
  try {
    const { name, email, phone, company, status, deal_value, source, notes } = req.body;
    if (!name || !email) return res.status(400).json({ error: "Name and email are required" });

    const [r] = await pool.query(
      "INSERT INTO customers (name,email,phone,company,status,deal_value,source,notes) VALUES (?,?,?,?,?,?,?,?)",
      [name, email, phone||null, company||null, status||"Lead", deal_value||0, source||null, notes||null]
    );
    const [[row]] = await pool.query("SELECT * FROM customers WHERE id=?", [r.insertId]);
    res.status(201).json(row);
  } catch (e) {
    if (e.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "Email already exists" });
    res.status(500).json({ error: e.message });
  }
};

exports.update = async (req, res) => {
  try {
    const { name, email, phone, company, status, deal_value, source, notes } = req.body;
    const [[exists]] = await pool.query("SELECT id FROM customers WHERE id=?", [req.params.id]);
    if (!exists) return res.status(404).json({ error: "Customer not found" });

    await pool.query(
      "UPDATE customers SET name=?,email=?,phone=?,company=?,status=?,deal_value=?,source=?,notes=? WHERE id=?",
      [name, email, phone||null, company||null, status, deal_value||0, source||null, notes||null, req.params.id]
    );
    const [[row]] = await pool.query("SELECT * FROM customers WHERE id=?", [req.params.id]);
    res.json(row);
  } catch (e) { res.status(500).json({ error: e.message }); }
};

exports.remove = async (req, res) => {
  try {
    const [[exists]] = await pool.query("SELECT id FROM customers WHERE id=?", [req.params.id]);
    if (!exists) return res.status(404).json({ error: "Customer not found" });
    await pool.query("DELETE FROM customers WHERE id=?", [req.params.id]);
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
};
