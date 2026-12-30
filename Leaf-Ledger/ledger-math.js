const SCALE = 1000000n;
const UNIT_SCALE=1000000000000n;
const units=Object.freeze({grams:['mass',UNIT_SCALE],ounces:['mass',28349523125000n],mg:['mass',1000000000n],kg:['mass',1000000000000000n],lb:['mass',453592370000000n],ml:['volume',UNIT_SCALE],liters:['volume',1000000000000000n],fl_oz:['volume',29573529562500n],piece:['count',UNIT_SCALE]});
function isUnit(unit){return typeof unit==='string'&&Object.hasOwn(units,unit);}
function roundRatio(n,d){return (n*2n+d)/(2n*d);}
function convertQuantity(value,from,to,extraGrams) {
    if(!isUnit(to))invalid('Invalid inventory unit.');
    if(from==='ounces_grams') {
        if(units[to][0]!=='mass')invalid('Mixed ounces and grams require a weight unit.');
        const n=qty(value==null||value===''?0:value)*units.ounces[1]+qty(extraGrams==null||extraGrams===''?0:extraGrams)*units.grams[1];
        const result=roundRatio(n,units[to][1]);
        if(result>100000000n*SCALE)invalid('Invalid quantity.');return result;
    }
    if(!isUnit(from)||units[from][0]!==units[to][0])invalid('Incompatible quantity units.');
    const result=roundRatio(qty(value)*units[from][1],units[to][1]);
    if(result>100000000n*SCALE)invalid('Invalid quantity.');return result;
}
function exactText(n,digits){const base=10n**BigInt(digits);return String(n/base)+(n%base?'.'+String(n%base).padStart(digits,'0').replace(/0+$/,''):'');}
function combinedQuantities(quantities){
    const groups=new Map();
    for(const [unit,t] of quantities){
        if(!isUnit(unit))invalid('Invalid inventory unit.');
        const key=units[unit][0];if(!groups.has(key))groups.set(key,[]);groups.get(key).push([unit,t]);
    }
    const result=[];
    for(const [group,rows] of groups){
        const nonzero=rows.filter(([,t])=>t!==0n);
        if(nonzero.length===0){for(const [unit,t] of rows)result.push({unit,quantity:text(t)});continue;}
        if(nonzero.length===1){result.push({unit:nonzero[0][0],quantity:text(nonzero[0][1])});continue;}
        const unit=group==='mass'?'grams':group==='volume'?'ml':'piece';
        const n=nonzero.reduce((sum,[u,t])=>sum+t*units[u][1],0n);
        result.push({unit,quantity:exactText(n,18)});
    }
    return result.sort((a,b)=>a.unit.localeCompare(b.unit));
}
function invalid(message) { throw Object.assign(new Error(message), {status:400}); }
function decimal(value, digits, label, legacy=false) {
    if (typeof value !== 'number' && typeof value !== 'string') invalid(`Invalid ${label}.`);
    const n=Number(value);
    if (!String(value).trim() || !Number.isFinite(n) || n<0 || n>100000000) invalid(`Invalid ${label}.`);
    if(legacy) {
        const fixed=n.toFixed(digits);
        if (Math.abs(n-Number(fixed))>Math.max(1e-12,Math.abs(n)*Number.EPSILON*2)) invalid(`${label} supports up to ${digits} decimal places.`);
        return BigInt(fixed.replace('.',''));
    }
    const match=String(value).trim().match(/^\+?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d+))?$/i);
    if(!match || String(value).length>128)invalid(`Invalid ${label}.`);
    const fraction=match[2]??match[3]??'', exponent=Number(match[4]||0), coefficient=BigInt((match[1]||'0')+fraction);
    if(!coefficient)return 0n;
    const shift=digits+exponent-fraction.length;
    if(!Number.isSafeInteger(shift)||Math.abs(shift)>128)invalid(`Invalid ${label}.`);
    let result;
    if(shift>=0)result=coefficient*10n**BigInt(shift);
    else {const divisor=10n**BigInt(-shift);if(coefficient%divisor)invalid(`${label} supports up to ${digits} decimal places.`);result=coefficient/divisor;}
    if(result>100000000n*10n**BigInt(digits))invalid(`Invalid ${label}.`);
    return result;
}
const qty=(v,legacy=false)=>decimal(v,6,'Quantity',legacy);
const cents=v=>decimal(v,2,'Amount paid');
const number=t=>Number(t)/Number(SCALE);
function text(t) { const sign=t<0n?'-':''; if(t<0n)t=-t; return sign+String(t/SCALE)+(t%SCALE?'.'+String(t%SCALE).padStart(6,'0').replace(/0+$/,''):''); }
function gcd(a,b) { while(b){[a,b]=[b,a%b];}return a; }
function money(c) {return `${c/100n}.${String(c%100n).padStart(2,'0')}`;}
function summarize(items) {
    const quantities=new Map(); let numerator=0n,denominator=1n,unknown=0,priced=0;
    for(const item of items){
        const current=qty(item.current_quantity,true);
        quantities.set(item.unit,(quantities.get(item.unit)||0n)+current);
        if(!current)continue;
        const total=qty(item.total_quantity,true);
        if(item.paid_cents==null || !total || current>total || !Number.isSafeInteger(item.paid_cents) || item.paid_cents<0){unknown++;continue;}
        priced++;
        numerator=numerator*total+BigInt(item.paid_cents)*current*denominator;denominator*=total;
        const divisor=gcd(numerator,denominator);numerator/=divisor;denominator/=divisor;
    }
    const rounded=(numerator*2n+denominator)/(denominator*2n);
    return {quantities:combinedQuantities(quantities), inventoryValue:money(rounded),unpricedInventory:unknown,pricedInventory:priced};
}
function legacyPurchaseCents(rate, quantity) {
    if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0) return null;
    try {
        const total=qty(quantity,true);
        if(!total)return null;
        const [coefficient, exponent='0']=String(rate).toLowerCase().split('e');
        const [whole, fraction='']=coefficient.split('.');
        const shift=Number(exponent)-fraction.length+2;
        let numerator=BigInt(whole+fraction)*total, denominator=SCALE;
        if(shift>=0)numerator*=10n**BigInt(shift);
        else denominator*=10n**BigInt(-shift);
        const result=(numerator*2n+denominator)/(denominator*2n);
        return result<=10000000000n?Number(result):null;
    } catch { return null; }
}
module.exports={qty,cents,number,text,money,summarize,legacyPurchaseCents,isUnit,convertQuantity};
