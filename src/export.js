export function downloadCanvas(canvas,filename){
  return new Promise((ok,fail)=>canvas.toBlob(blob=>{
    if(!blob){fail(Error('Не удалось создать PNG. Проверьте свободную память.'));return}
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob);a.download=filename;a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),30000);ok()
  },'image/png'))
}
