
'use strict';
const el = id => document.getElementById(id);
const demoPassword = 'Cinnamon Table 27!';
const profiles = {
  customer: ['Customer account', 'See your own orders and reservations.'],
  worker: ['Staff dashboard', 'Process restaurant orders and check in reservations.'],
  courier: ['Courier dashboard', 'View and update only deliveries assigned to you.'],
  admin: ['Admin dashboard', 'Manage restaurant operations and ordinary staff accounts.'],
  owner: ['Owner dashboard', 'Manage restaurant operations.', 'Appoint or revoke restaurant admins.']
};
const fixtures = Object.keys(profiles);
let screen = 'login';
let challenge = null;
let customer = null;
let busy = false;
const canonical = value => value.trim().toLowerCase();
const cryptoBytes = size => crypto.getRandomValues(new Uint8Array(size));
async function proof(password,salt) {
  const raw = await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},raw,256);
  return Array.from(new Uint8Array(bits)).join(',');
}
function clearMessages() { document.querySelectorAll('.msg').forEach(n => n.textContent=''); }
function error(form,message) { form.querySelector('.msg').textContent=message; }
function show(id) {
  screen=id; clearMessages();
  for (const node of document.querySelectorAll('article > section')) node.hidden=node.id!==id;
  el('pendingLink').hidden=!challenge;
  for(const button of document.querySelectorAll('.eye.shown')) button.click();
  const help = {
    register:['Fill the registration form with fictional details to try it immediately.','Fill example details'],
    verify:['The practice inbox stands in for the email you would receive.','Open practice inbox'],
    login:['Use your new customer account or try one of the restaurant test accounts.','Choose a test account'],
    home:['Sign out to compare what a different restaurant account can see.','Sign out']
  };
  el('practiceAction').textContent = id==='login' ? 'Try a demo account' : help[id]?.[1] || 'Back to sign in';
  el('practiceAction').hidden = id==='home';
  document.title = el(id).querySelector('h1').textContent.replace(/\.$/,'')+' · Table Service';
  window.scrollTo(0,0);
  el(id).querySelector('h1').focus({preventScroll:true});
}
document.querySelectorAll('[data-password]').forEach(slot => {
  const {password:id,label,purpose}=slot.dataset;
  slot.innerHTML='<label></label><div class="input pass"><svg class="icon" aria-hidden="true"><use href="#lock"/></svg><input type="password" required><button type="button" class="eye"><svg class="icon" aria-hidden="true"><use href="#eye"/></svg></button></div>';
  const input=slot.querySelector('input'),button=slot.querySelector('button'),caption=slot.querySelector('label');
  input.id=id;input.name=id;input.autocomplete=purpose;input.maxLength=128;
  caption.textContent=label;caption.htmlFor=id;button.setAttribute('aria-controls',id);
  button.setAttribute('aria-label','Show '+label.toLowerCase());
  button.onclick=()=>{
    const visible=input.type==='password';input.type=visible?'text':'password';
    button.classList.toggle('shown',visible);button.querySelector('use').setAttribute('href',visible?'#eyeoff':'#eye');button.setAttribute('aria-label',(visible?'Hide ':'Show ')+label.toLowerCase());
  };
  input.placeholder=id==='loginPassword'?'Enter your password':label.includes('Confirm')?'Repeat your password':'At least 15 characters';
  if(id==='newPassword'||id==='replacement')input.minLength=15;
});
document.querySelectorAll('[data-go]').forEach(button=>button.onclick=()=>show(button.dataset.go));
function newCode(){
  let sample;
  do { sample=crypto.getRandomValues(new Uint32Array(1))[0]; } while(sample>=4294000000);
  const number=sample%1000000;
  const code=String(number).padStart(6,'0');
  challenge={code,expires:Date.now()+600000,sent:Date.now(),tries:0};
  el('otp').value='';el('demoOtp').textContent=code;el('inbox').open=false;
}
el('registerForm').onsubmit=async event=>{
  event.preventDefault(); if(busy)return; const form=event.currentTarget;clearMessages();
  const first=el('first').value.trim(),last=el('last').value.trim(),phone=el('phone').value.trim();
  const email=canonical(el('email').value),username=canonical(el('username').value);
  if(!first||!last||!/^\+?[\d ()-]+$/.test(phone)|| !/^\d{7,15}$/.test(phone.replace(/\D/g,'')))return error(form,'Enter your names and a telephone number with 7–15 digits.');
  if(fixtures.some(key=>username==='test_'+key||email===key+'@example.test'))return error(form,'Choose a different sample username and email.');
  if(el('newPassword').value!==el('confirm').value)return error(form,'The two passwords must match.');
  if(customer?.verified)return error(form,'This walkthrough keeps one new customer at a time. Refresh to start over.');
  busy=true;form.querySelector('.primary').disabled=true;
  try {
    const salt=cryptoBytes(16);const hash=await proof(el('newPassword').value,salt);
    customer={first,email,username,salt,hash,verified:false};form.reset();newCode();el('resendStatus').textContent='';
    el('destination').textContent=email;show('verify');
  } catch {error(form,'Open this file in a current browser that supports Web Crypto, such as Edge or Chrome.');}
  finally{busy=false;form.querySelector('.primary').disabled=false;}
};
el('resend').onclick=()=>{
  if(!challenge)return;
  const remaining=Math.ceil((challenge.sent+60000-Date.now())/1000);
  if(remaining>0){el('resendStatus').textContent='Try again in '+remaining+' seconds.';return;}
  newCode();clearMessages();el('resendStatus').textContent='A replacement code is in the practice inbox.';
};
el('verifyForm').onsubmit=event=>{
  event.preventDefault();const form=event.currentTarget;
  if(!challenge||Date.now()>=challenge.expires||challenge.tries>=5)return error(form,'This code is no longer active. Request a new code.');
  if(el('otp').value!==challenge.code){challenge.tries++;return error(form,challenge.tries===5?'Request a new code.':'Incorrect code. Try again.');}
  customer.verified=true;challenge=null;el('otp').value='';el('demoOtp').textContent='';
  el('identifier').value=customer.email;el('loginIntro').textContent='Email verified. Sign in with your email or username.';show('login');
};
function signedIn(kind,name){
  const [title,...permissions]=profiles[kind];el('homeTitle').textContent=title;el('welcome').textContent='Signed in as '+name+'.';
  el('permissions').replaceChildren(...permissions.map(p=>{const li=document.createElement('li');li.textContent=p;return li;}));
  el('sessionNote').textContent=el('remember').checked?'Remember me is selected for this practice session. Refreshing clears this tab.':'This practice session ends on refresh.';
  const remember = el('remember').checked;
  const rememberedName = remember ? el('identifier').value : '';
  el('loginForm').reset();el('identifier').value=rememberedName;el('remember').checked=remember;show('home');
}
el('loginForm').onsubmit=async event=>{
  event.preventDefault();if(busy)return;const form=event.currentTarget;clearMessages();
  const id=canonical(el('identifier').value),password=el('loginPassword').value;
  const fixture=fixtures.find(k=>id==='test_'+k||id===k+'@example.test');
  if(fixture && password===demoPassword){signedIn(fixture,'Test '+fixture);return;}
  busy=true;form.querySelector('.primary').disabled=true;
  try{
    if(customer && (customer.email===id||customer.username===id) && await proof(password,customer.salt)===customer.hash){
      if(!customer.verified)return error(form,'Verify your pending email to finish setting up this practice account.');
      signedIn('customer',customer.first);return;
    }
    error(form,'Check your email or username and password.');
  }catch{error(form,'Open this practice file in a current version of Edge or Chrome.');}
  finally{busy=false;form.querySelector('.primary').disabled=false;}
};
function signOut(){el('loginIntro').textContent='You signed out. Use your email or username to sign in again.';show('login');}
el('logout').onclick=signOut;
el('fillFixture').onclick=()=>{el('samples').close();clearMessages();el('identifier').value='test_'+el('fixture').value;el('loginPassword').value=demoPassword;el('loginForm').querySelector('.primary').focus();};
el('practiceAction').onclick=()=>{
  if(screen==='register'){
    const data={first:'Amaya',last:'Perera',phone:'+94 77 123 4567',username:'amaya_p',email:'amaya@example.test',newPassword:demoPassword,confirm:demoPassword};
    for(const [key,value] of Object.entries(data)) el(key).value=value;
    el('registerForm').querySelector('.primary').focus();
  }else if(screen==='verify'){el('inbox').open=true;el('otp').focus();}
  else if(screen==='login'){el('samples').showModal();}
  else show('login');
};

el('closeDialog').onclick=()=>el('samples').close();
el('samples').addEventListener('click',event=>{
  if(event.target===el('samples')) {
    const r=event.target.getBoundingClientRect();
    if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom)event.target.close();
  }
});
// Recovery is limited to the fictional account registered in this tab.
let recovery = null;
el('forgotForm').onsubmit=event=>{
  event.preventDefault();
  const form=event.currentTarget;
  if(!customer?.verified || canonical(el('resetEmail').value)!==customer.email){
    return error(form,'Use the customer email you verified in this tab. For a sample account, choose “Try a demo account” on the sign-in screen.');
  }
  if(!recovery || Date.now()>=recovery.sent+60000){
    recovery={code:String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,'0'),sent:Date.now(),tries:0};
  }
  el('resetOtp').textContent=recovery.code;
  el('changeForm').reset();el('resetInbox').open=false;show('change');
};
el('changeForm').onsubmit=async event=>{
  event.preventDefault();
  const form=event.currentTarget;
  if(busy)return;
  if(!recovery || Date.now()>=recovery.sent+600000 || recovery.tries>=5)return error(form,'Request a fresh code after the one-minute cooldown.');
  if(el('resetCode').value!==recovery.code){recovery.tries++;return error(form,'Incorrect reset code.');}
  if(el('replacement').value!==el('repeat').value)return error(form,'Passwords must match.');
  busy=true;
  try{
    const salt=cryptoBytes(16),hash=await proof(el('replacement').value,salt);
    customer.salt=salt;customer.hash=hash;recovery=null;el('resetOtp').textContent='';
    form.reset();el('loginForm').reset();el('identifier').value=customer.email;
    el('loginIntro').textContent='Your practice password has been updated.';show('login');
  }catch{error(form,'Unable to update your practice password. Try again in a current browser.');}
  finally{busy=false;}
};
