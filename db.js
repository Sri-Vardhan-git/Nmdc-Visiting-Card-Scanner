const mysql = require("mysql2");

const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "12345678",
  database: "card_scannerr"
});

db.connect((err)=>{
  if(err){
    console.log("Database error:",err);
  } else {
    console.log("MySQL Connected");
  }
});

module.exports = db;