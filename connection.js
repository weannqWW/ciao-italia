// Только общедоступные параметры отдельного проекта Supabase.
export const connection=Object.freeze({
 project:'',
 publishable:''
})
export function projectURL({project,publishable}){
 if(!project&&!publishable)return ''
 if(!/^[a-z0-9]{20}$/.test(project)||!/^sb_publishable_[A-Za-z0-9_-]{18,120}$/.test(publishable))throw Error('Проверьте публичные параметры семейного проекта.')
 return 'https://'+project+'.supabase.co/rest/v1/rpc/ciao_family_sync'
}
