// Только общедоступные параметры отдельного проекта Supabase.
export const connection=Object.freeze({
 project:'raaekdwjbpmqntipiifk',
 publishable:'sb_publishable_lU1HsXi1IG0nc9QjsAY9QA_XZ30h66i'
})
export function projectURL({project,publishable}){
 if(!project&&!publishable)return ''
 if(!/^[a-z0-9]{20}$/.test(project)||!/^sb_publishable_[A-Za-z0-9_-]{18,120}$/.test(publishable))throw Error('Проверьте публичные параметры семейного проекта.')
 return 'https://'+project+'.supabase.co/rest/v1/rpc/ciao_family_sync'
}
