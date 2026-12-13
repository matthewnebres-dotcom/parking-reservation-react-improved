import express from 'express';
import cors from 'cors';
import session from 'express-session';
import MySQLStoreFactory from 'express-mysql-session';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import dotenv from 'dotenv';
import pool from './db.js';
import {requireAuth,requireAdmin} from './middleware.js';

dotenv.config();
const app=express();
const MySQLStore=MySQLStoreFactory(session);
const sessionStore=new MySQLStore({
  host:process.env.DB_HOST, port:Number(process.env.DB_PORT||3306),
  user:process.env.DB_USER, password:process.env.DB_PASSWORD,
  database:process.env.DB_NAME
});
app.use(cors({origin:process.env.CLIENT_ORIGIN||'http://localhost:5173',credentials:true}));
app.use(express.json());
app.set('trust proxy', 1);
app.use(session({
  key:'parking.sid', secret:process.env.SESSION_SECRET||'development-only-change-me',
  store:sessionStore, resave:false, saveUninitialized:false,
  cookie: {
  httpOnly: true,
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 8 * 60 * 60 * 1000
}
}));
const asyncRoute=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const cleanUser=u=>({user_id:u.user_id,full_name:u.full_name,email:u.email,contact_no:u.contact_no,username:u.username,role:u.role});
const validDate=(a,b)=>a && b && new Date(a)<new Date(b);
const mysqlDateTime=value=>String(value||'').replace('T',' ').length===16 ? String(value).replace('T',' ')+':00' : String(value||'').replace('T',' ');

app.get('/api/health',(req,res)=>res.json({status:'ok'}));
app.get('/api/session',(req,res)=>res.json({user:req.session.user||null}));
app.post('/api/register',asyncRoute(async(req,res)=>{
  const {full_name,email,contact_no,username,password}=req.body;
  if(!full_name||!email||!contact_no||!username||!password||password.length<8)
    return res.status(400).json({message:'Complete all fields. Password must contain at least 8 characters.'});
  const hash=await bcrypt.hash(password,12);
  try {
    const [r]=await pool.execute('INSERT INTO users(full_name,email,contact_no,username,password_hash) VALUES(?,?,?,?,?)',[full_name.trim(),email.trim().toLowerCase(),contact_no.trim(),username.trim(),hash]);
    const user={user_id:r.insertId,full_name,email:email.toLowerCase(),contact_no,username,role:'customer'};
    req.session.user=user; res.status(201).json({user,message:'Account created.'});
  } catch(e){ if(e.code==='ER_DUP_ENTRY') return res.status(409).json({message:'Email or username is already registered.'}); throw e; }
}));
app.post('/api/login',asyncRoute(async(req,res)=>{
  const {username,password}=req.body;
  const [rows]=await pool.execute('SELECT * FROM users WHERE username=? AND is_active=1',[username||'']);
  if(!rows.length||!await bcrypt.compare(password||'',rows[0].password_hash)) return res.status(401).json({message:'Incorrect username or password.'});
  req.session.user=cleanUser(rows[0]); res.json({user:req.session.user,message:'Logged in.'});
}));
app.post('/api/logout',(req,res)=>req.session.destroy(()=>res.json({message:'Logged out.'})));

app.get('/api/locations',requireAuth,asyncRoute(async(req,res)=>{
 const [rows]=await pool.query('SELECT location_id,location_name,address FROM parking_locations WHERE is_active=1 ORDER BY location_name');res.json(rows);
}));
app.get('/api/spaces',requireAuth,asyncRoute(async(req,res)=>{
 const {location_id,start_at,end_at,vehicle_type}=req.query;
 if(!validDate(start_at,end_at)) return res.status(400).json({message:'Choose a valid start and end time.'});
 const [rows]=await pool.execute(`
 SELECT p.space_id,p.slot_code,p.vehicle_type,p.space_status,
 EXISTS(SELECT 1 FROM reservations r WHERE r.space_id=p.space_id AND r.status='confirmed'
 AND r.start_at < ? AND r.end_at > ?) AS is_reserved
 FROM parking_spaces p WHERE p.location_id=? AND p.space_status='active'
 AND (p.vehicle_type='any' OR p.vehicle_type=?)
 ORDER BY p.slot_code`,[mysqlDateTime(end_at),mysqlDateTime(start_at),location_id,['motorcycle','car'].includes(vehicle_type)?vehicle_type:'motorcycle']);
 res.json(rows.map(x=>({...x,is_available:!Boolean(x.is_reserved)})));
}));
app.post('/api/reservations',requireAuth,asyncRoute(async(req,res)=>{
 const {space_id,vehicle_type,plate_number,start_at,end_at}=req.body;
 if(!space_id||!['motorcycle','car'].includes(vehicle_type)||!plate_number||!validDate(start_at,end_at)) return res.status(400).json({message:'Please provide valid reservation details.'});
 if(new Date(start_at)<=new Date()) return res.status(400).json({message:'Reservation must start in the future.'});
 const conn=await pool.getConnection();
 try {
  await conn.beginTransaction();
  const [spaces]=await conn.execute('SELECT space_id,vehicle_type,space_status FROM parking_spaces WHERE space_id=? FOR UPDATE',[space_id]);
  if(!spaces.length||spaces[0].space_status!=='active') throw Object.assign(new Error('Parking space is unavailable.'),{status:409});
  if(spaces[0].vehicle_type!=='any'&&spaces[0].vehicle_type!==vehicle_type) throw Object.assign(new Error('Vehicle type does not match this slot.'),{status:400});
  const [conflicts]=await conn.execute("SELECT reservation_id FROM reservations WHERE space_id=? AND status='confirmed' AND start_at < ? AND end_at > ? FOR UPDATE",[space_id,end_at,start_at]);
  if(conflicts.length) throw Object.assign(new Error('This slot was just reserved for an overlapping time.'),{status:409});
  const ref='PR-'+crypto.randomBytes(5).toString('hex').toUpperCase();
  const [r]=await conn.execute("INSERT INTO reservations(user_id,space_id,vehicle_type,plate_number,start_at,end_at,reference_code) VALUES(?,?,?,?,?,?,?)",[req.session.user.user_id,space_id,vehicle_type,plate_number.trim(),mysqlDateTime(start_at),mysqlDateTime(end_at),ref]);
  await conn.commit();res.status(201).json({reservation_id:r.insertId,reference_code:ref,message:'Reservation confirmed.'});
 } catch(e){await conn.rollback();throw e;} finally{conn.release();}
}));
app.get('/api/reservations',requireAuth,asyncRoute(async(req,res)=>{
 const [rows]=await pool.execute(`SELECT r.*,p.slot_code,l.location_name,l.address FROM reservations r JOIN parking_spaces p ON p.space_id=r.space_id JOIN parking_locations l ON l.location_id=p.location_id WHERE r.user_id=? ORDER BY r.created_at DESC`,[req.session.user.user_id]);res.json(rows);
}));
app.patch('/api/reservations/:id/cancel',requireAuth,asyncRoute(async(req,res)=>{
 const [r]=await pool.execute("UPDATE reservations SET status='cancelled' WHERE reservation_id=? AND user_id=? AND status='confirmed' AND start_at>NOW()",[req.params.id,req.session.user.user_id]);
 if(!r.affectedRows)return res.status(400).json({message:'Reservation cannot be cancelled.'});
 res.json({message:'Reservation cancelled.'});
}));
app.get('/api/profile',requireAuth,asyncRoute(async(req,res)=>{
 const [rows]=await pool.execute('SELECT full_name,email,contact_no,username FROM users WHERE user_id=?',[req.session.user.user_id]);res.json(rows[0]);
}));
app.put('/api/profile',requireAuth,asyncRoute(async(req,res)=>{
 const {full_name,email,contact_no}=req.body;
 if(!full_name||!email||!contact_no)return res.status(400).json({message:'Complete all profile fields.'});
 await pool.execute('UPDATE users SET full_name=?,email=?,contact_no=? WHERE user_id=?',[full_name,email,contact_no,req.session.user.user_id]);
 req.session.user.full_name=full_name;req.session.user.email=email;req.session.user.contact_no=contact_no;
 res.json({message:'Profile updated.'});
}));

// Admin API
app.get('/api/admin/summary',requireAdmin,asyncRoute(async(req,res)=>{
 const [[{customers}]] = await pool.query("SELECT COUNT(*) customers FROM users WHERE role='customer'");
 const [[{spaces}]] = await pool.query("SELECT COUNT(*) spaces FROM parking_spaces WHERE space_status='active'");
 const [[{reservations}]] = await pool.query("SELECT COUNT(*) reservations FROM reservations WHERE status='confirmed'");
 res.json({customers,spaces,reservations});
}));
app.get('/api/admin/locations',requireAdmin,asyncRoute(async(req,res)=>{const [r]=await pool.query('SELECT * FROM parking_locations ORDER BY location_id DESC');res.json(r);}));
app.post('/api/admin/locations',requireAdmin,asyncRoute(async(req,res)=>{
 const {location_name,address,description}=req.body;if(!location_name||!address)return res.status(400).json({message:'Name and address are required.'});
 const [r]=await pool.execute('INSERT INTO parking_locations(location_name,address,description) VALUES(?,?,?)',[location_name,address,description||'']);res.status(201).json({location_id:r.insertId,message:'Location added.'});
}));
app.get('/api/admin/spaces',requireAdmin,asyncRoute(async(req,res)=>{
 const [r]=await pool.query('SELECT p.*,l.location_name FROM parking_spaces p JOIN parking_locations l ON l.location_id=p.location_id ORDER BY p.space_id DESC');res.json(r);
}));
app.post('/api/admin/spaces',requireAdmin,asyncRoute(async(req,res)=>{
 const {location_id,slot_code,vehicle_type}=req.body;if(!location_id||!slot_code)return res.status(400).json({message:'Location and slot code are required.'});
 try{const [r]=await pool.execute('INSERT INTO parking_spaces(location_id,slot_code,vehicle_type) VALUES(?,?,?)',[location_id,slot_code,vehicle_type||'any']);res.status(201).json({space_id:r.insertId,message:'Parking space added.'});}
 catch(e){if(e.code==='ER_DUP_ENTRY')return res.status(409).json({message:'That slot code already exists at this location.'});throw e;}
}));
app.patch('/api/admin/spaces/:id',requireAdmin,asyncRoute(async(req,res)=>{
 const {space_status}=req.body;if(!['active','maintenance','disabled'].includes(space_status))return res.status(400).json({message:'Invalid status.'});
 await pool.execute('UPDATE parking_spaces SET space_status=? WHERE space_id=?',[space_status,req.params.id]);res.json({message:'Parking space updated.'});
}));
app.get('/api/admin/reservations',requireAdmin,asyncRoute(async(req,res)=>{
 const [r]=await pool.query(`SELECT r.*,u.full_name,p.slot_code,l.location_name FROM reservations r JOIN users u ON u.user_id=r.user_id JOIN parking_spaces p ON p.space_id=r.space_id JOIN parking_locations l ON l.location_id=p.location_id ORDER BY r.created_at DESC`);res.json(r);
}));
app.patch('/api/admin/reservations/:id',requireAdmin,asyncRoute(async(req,res)=>{
 const {status}=req.body;if(!['confirmed','cancelled','completed'].includes(status))return res.status(400).json({message:'Invalid status.'});
 if(status==='confirmed')return res.status(400).json({message:'Re-confirmation is disabled in this starter version. Create a new reservation after checking availability.'});
 await pool.execute('UPDATE reservations SET status=? WHERE reservation_id=?',[status,req.params.id]);res.json({message:'Reservation status updated.'});
}));
app.get('/api/admin/users',requireAdmin,asyncRoute(async(req,res)=>{
 const [r]=await pool.query("SELECT user_id,full_name,email,contact_no,username,is_active,created_at FROM users WHERE role='customer' ORDER BY created_at DESC");res.json(r);
}));
app.patch('/api/admin/users/:id',requireAdmin,asyncRoute(async(req,res)=>{
 const {is_active}=req.body;await pool.execute("UPDATE users SET is_active=? WHERE user_id=? AND role='customer'",[Boolean(is_active),req.params.id]);res.json({message:'Customer account updated.'});
}));

app.use((err,req,res,next)=>{console.error(err);res.status(err.status||500).json({message:err.status?err.message:'Server error. Check API terminal and database connection.'});});
const port = Number(process.env.PORT || 4000);

if (process.env.NODE_ENV !== 'production') {
  app.listen(port, () => {
    console.log(`Parking API running at http://localhost:${port}`);
  });
}

export default app;