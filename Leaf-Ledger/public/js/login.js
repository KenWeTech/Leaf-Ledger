document.addEventListener('DOMContentLoaded',async()=>{
    const form=document.getElementById('loginForm'),message=document.getElementById('login-message-area'),params=new URLSearchParams(location.search);
    function show(text){message.textContent=text;message.className='alert alert-error';}
    if(params.get('message'))show(params.get('message'));
    const button=form.querySelector('button');button.disabled=true;let setup=false;
    try {const r=await fetch('/setup-status');if(!r.ok)throw Error();setup=(await r.json()).required;
        if(setup){document.getElementById('setupFields').hidden=false;form.password.minLength=8;document.getElementById('password-policy').hidden=false;form.allowShortPassword.addEventListener('change',()=>{form.password.minLength=form.allowShortPassword.checked?1:8;});form.password.autocomplete='new-password';button.textContent='Create account';document.getElementById('random-phrase').textContent='First-run setup';}
        button.disabled=false;
    }catch(e){show('Could not connect to the server. Refresh to retry.');return;}
    form.addEventListener('submit',async e=>{e.preventDefault();button.disabled=true;try{
        const r=await fetch(setup?'/setup':'/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...Object.fromEntries(new FormData(form)),allowShortPassword:setup&&form.allowShortPassword.checked})});const result=await r.json();if(!r.ok)throw Error(result.error||'Login failed.');
        let target='/';try{const u=new URL(params.get('redirect')||'/',location.origin);if(u.origin===location.origin&&u.pathname!='/login.html')target=u.pathname+u.search;}catch(e){}location.replace(target);
    }catch(e){show(e.message);button.disabled=false;}});
});
