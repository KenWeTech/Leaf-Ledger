function startDiscovery({port,protocol}, createBonjour=()=>require('bonjour')()) {
    let bonjour, stopping;
    const name='Leaf Ledger Web Server', host='leafledger.local';
    const logError=err=>console.error(`[mDNS Error] ${err.message}`);
    let reportedDecodeWarning=false;
    const logWarning=err=>{
        const message=err.message;
        if(message==='Cannot decode name (bad pointer)' || message==='Cannot decode name (bad label)') {
            if(!reportedDecodeWarning) {
                reportedDecodeWarning=true;
                console.warn(`[mDNS Warning] Ignored an undecodable DNS packet (${message}). Further matching packet warnings will be suppressed until restart.`);
            }
            return;
        }
        console.warn(`[mDNS Warning] ${message}`);
    };
    try {
        bonjour=createBonjour();
        const socket=bonjour._server?.mdns;
        socket?.on('error',logError);
        socket?.on('warning',logWarning);
        const service=bonjour.publish({name,type:protocol,port,protocol:'tcp',host});
        service.on('up',()=>console.log(`[mDNS] ${name} advertised at ${protocol}://${host}:${port}`));
        service.on('error',logError);
    } catch(err) {
        logError(err);
        try { bonjour?.destroy(); } catch(e) { logError(e); }
        return {stop:()=>Promise.resolve()};
    }
    return {stop(){
        if(stopping)return stopping;
        stopping=new Promise(resolve=>{
            console.log('[Server Shutdown] Stopping mDNS service...');
            let done=false;
            const finish=()=>{
                if(done)return;
                done=true;clearTimeout(timer);
                try { bonjour.destroy(); } catch(err) { logError(err); }
                resolve();
            };
            const timer=setTimeout(finish,2000);
            try { bonjour.unpublishAll(err=>{if(err)logError(err);finish();}); }
            catch(err){logError(err);finish();}
        });
        return stopping;
    }};
}
module.exports={startDiscovery};
