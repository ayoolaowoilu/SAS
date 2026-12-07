import mysql, { type Pool } from "mysql2/promise";

declare global {
  var sasMysqlPool: Pool | undefined;
}

export function getDatabase(): Pool {
  const { MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE, MYSQL_SSL } = process.env;
  if (!MYSQL_HOST || !MYSQL_USER || MYSQL_PASSWORD === undefined || !MYSQL_DATABASE) {
    throw new Error("MySQL is not configured. Set MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, and MYSQL_DATABASE.");
  }

  if (!global.sasMysqlPool) {
    global.sasMysqlPool = mysql.createPool({
      host: MYSQL_HOST,
      port: Number(process.env.MYSQL_PORT || 3306),
      user: MYSQL_USER,
      password: MYSQL_PASSWORD,
      database: MYSQL_DATABASE,
      waitForConnections: true,
      connectionLimit: 10,
      timezone: "Z",
      charset: "utf8mb4",
      ssl: MYSQL_SSL === "true" ? { rejectUnauthorized: true } : undefined,
    });
  }

  return global.sasMysqlPool;
}
