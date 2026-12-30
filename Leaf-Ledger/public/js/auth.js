const originalFetch = window.fetch.bind(window);
window.fetch = async (...args) => {
    const response = await originalFetch(...args);
    const url = new URL(typeof args[0]==='string' ? args[0] : args[0].url,location.href);
    if(response.status===401 && url.origin===location.origin && url.pathname.startsWith('/api/')) {
        location.replace('/login.html?redirect='+encodeURIComponent(location.pathname+location.search));
        return new Promise(()=>{});
    }
    return response;
};
document.addEventListener('DOMContentLoaded',async()=>{
    try {const res=await fetch('/session-check');if(!res.ok||!(await res.json()).loggedIn){location.replace('/login.html?redirect='+encodeURIComponent(location.pathname+location.search));return;}document.body.classList.remove('is-loading');}
    catch(e){location.replace('/login.html');}
    document.querySelectorAll('.logo-refresh').forEach(logo=>logo.addEventListener('click',e=>{e.preventDefault();location.reload();}));
    const logout=document.getElementById('logoutButton');if(logout)logout.addEventListener('click',async e=>{e.preventDefault();try{const r=await fetch('/logout',{method:'POST'});if(!r.ok)throw Error();location.replace('/login.html');}catch(e){await ledgerAlert('Logout failed.');}});
});
