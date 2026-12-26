import pool from "../config/database.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

// signup
export const signup = async (req, res) => {
  try {
    const { name, email, password } = req.body ?? {};

    if (
  !isNonEmptyString(name) ||
  !isNonEmptyString(email) ||
  typeof password !== "string"
) {
  return res.status(400).json({
    message: "Name, email and password are required",
  });
}
if (name.trim().length > 100) {
  return res.status(400).json({ message: "Name must be 100 characters or fewer" });
}
const normalizedEmail = email.trim().toLowerCase();
if (!EMAIL_REGEX.test(normalizedEmail)) {
  return res.status(400).json({ message: "Invalid email address" });
}
if (password.length < 8) {
  return res.status(400).json({ message: "Password must be at least 8 characters" });
}

    const existingUser = await pool.query(
      "SELECT id FROM users WHERE email = $1",
      [normalizedEmail]
    );

    if (existingUser.rows.length > 0) {
      return res.status(409).json({
        message: "Email already registered",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // Public signup always creates a fan account.
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'fan')
       RETURNING id, name, email, role`,
      [name.trim(), normalizedEmail, passwordHash]
    );

    const user = result.rows[0];

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.status(201).json({ token, user });

} catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ message: "Email already registered" });
    }

    console.error("Signup error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

// login
export const login = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (!isNonEmptyString(email) || typeof password !== "string") {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const result = await pool.query(
      `SELECT id, name, email, password_hash, role
       FROM users
       WHERE email = $1`,
      [normalizedEmail]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const user = result.rows[0];

    const isPasswordValid = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.status(200).json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });

  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};
