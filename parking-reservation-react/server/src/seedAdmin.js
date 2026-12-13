import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import pool from './db.js';
dotenv.config();
const [full_name,email,username,password]=process.argv.slice(2);
if(!full_name||!email||!username||!password){console.log('Usage: npm run seed:admin -- "Full Name" email username password');process.exit(1);}
const hash=await bcrypt.hash(password,12);
try{
 await pool.execute("INSERT INTO users(full_name,email,contact_no,username,password_hash,role) VALUES(?,?,?,?,?,'admin')",[full_name,email,'',username,hash]);
 console.log('Admin account created.');
}catch(e){console.error(e.code==='ER_DUP_ENTRY'?'Email or username already exists.':e.message);process.exitCode=1;}
await pool.end();
