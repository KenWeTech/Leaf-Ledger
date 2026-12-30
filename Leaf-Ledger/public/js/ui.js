function ledgerIcon(name, extraClass='') {
    if (!/^[a-z-]+$/.test(name)) return '';
    return `<svg class="ui-icon ${extraClass}" aria-hidden="true" focusable="false"><use href="/assets/icons.svg#${name}" xlink:href="/assets/icons.svg#${name}" xmlns:xlink="http://www.w3.org/1999/xlink"/></svg>`;
}
function formatQuantities(quantities) {
    return (quantities||[]).map(q=>`${q.quantity} ${unitLabel(q.unit,q.quantity)}`).join(' · ') || '0';
}
function formatValue(record) {
    const unknown=record.unpricedInventory||0;
    if(unknown&&!record.pricedInventory)return `Unknown (${unknown} unpriced ${unknown===1?'item':'items'})`;
    return `$${record.inventoryValue||'0.00'}${unknown?` (known value; ${unknown} unpriced ${unknown===1?'item':'items'})`:''}`;
}
function ledgerDialog(message,confirm=false) {
    return new Promise(resolve=>{
        const dialog=document.createElement('dialog');dialog.className='ledger-dialog';dialog.setAttribute('aria-labelledby','ledger-dialog-title');
        const title=document.createElement('h2');title.id='ledger-dialog-title';title.textContent=confirm?'Confirm':'Leaf Ledger';
        const text=document.createElement('p');text.textContent=message;
        const form=document.createElement('form');form.method='dialog';form.className='ledger-dialog-actions';
        if(confirm){const cancel=document.createElement('button');cancel.type='submit';cancel.value='cancel';cancel.className='button-link button-link-secondary';cancel.textContent='Cancel';cancel.autofocus=true;form.append(cancel);}
        const ok=document.createElement('button');ok.type='submit';ok.value='ok';ok.className='button-link';ok.textContent=confirm?'Confirm':'OK';form.append(ok);
        dialog.append(title,text,form);document.body.append(dialog);
        dialog.addEventListener('close',()=>{const result=dialog.returnValue==='ok';dialog.remove();resolve(result);},{once:true});
        dialog.showModal();
    });
}
const ledgerConfirm=message=>ledgerDialog(message,true);
const ledgerAlert=message=>ledgerDialog(message);

const unitLabels={grams:'g',ounces:'oz',mg:'mg',kg:'kg',lb:'lb',ml:'mL',liters:'L',fl_oz:'fl oz',piece:'piece',ounces_grams:'oz + g'};
function unitLabel(unit,quantity){return unit==='piece'&&String(quantity)!=='1'?'pieces':unitLabels[unit]||unit||'';}
const unitChoices={grams:'Grams (g)',ounces:'Ounces (oz)',mg:'Milligrams (mg)',kg:'Kilograms (kg)',lb:'Pounds (lb)',ounces_grams:'Ounces + grams',ml:'Milliliters (mL)',liters:'Liters (L)',fl_oz:'US fluid ounces (fl oz)',piece:'Pieces / items'};
function quantityInputs(form,keys,unitSelect) {
    const entries=keys.map(key=>{
        const input=form.elements[key],label=form.querySelector(`label[for="${key}"]`),title=label.textContent,required=input.required,min=input.min;
        const extra=document.createElement('div');extra.className='mixed-quantity';extra.hidden=true;
        const extraLabel=document.createElement('label');extraLabel.htmlFor=key+'_grams';extraLabel.textContent=title.replace(/[:*]+$/,'')+' (g)';
        const grams=document.createElement('input');grams.type='number';grams.name=grams.id=key+'_grams';grams.min='0';grams.step='0.000001';grams.disabled=true;
        extra.append(extraLabel,grams);input.insertAdjacentElement('afterend',extra);
        return {input,label,title,required,min,extra,grams};
    });
    return function sync(){const unit=unitSelect.value,mixed=unit==='ounces_grams';for(const e of entries){e.label.textContent=mixed?e.title.replace(/[:*]+$/,'')+' (oz)':e.title;e.extra.hidden=!mixed;e.grams.disabled=!mixed;e.input.required=!mixed&&e.required;e.input.min=mixed?'0':e.min;if(!mixed)e.grams.value='';}return mixed;};
}
function sessionUnitControls(form,inventorySelect){
    const selector=form.elements.amount_unit,note=document.getElementById('amount_unit_display'),sync=quantityInputs(form,['amount_used'],selector);
    function display(){const selected=inventorySelect.selectedOptions[0]?.dataset.unit;sync();note.textContent=selected&&selector.value!==selected?`Converted to ${unitLabel(selected,1)} at six decimal places when saved.`:selected?`Stash unit: ${unitLabel(selected,1)}`:'';}
    selector.addEventListener('change',()=>{form.amount_used.value='';form.elements.amount_used_grams.value='';display();});
    return function update(){const selected=inventorySelect.selectedOptions[0]?.dataset.unit;selector.replaceChildren();if(!selected){selector.add(new Option('Select stash item first',''));selector.disabled=true;}else{const choices=['grams','ounces','mg','kg','lb'].includes(selected)?['grams','ounces','mg','kg','lb','ounces_grams']:['ml','liters','fl_oz'].includes(selected)?['ml','liters','fl_oz']:[selected];for(const u of choices)selector.add(new Option(unitChoices[u]||u,u));selector.disabled=false;selector.value=selected;}display();};
}
