import {useEffect,useMemo,useState} from 'react'
import {ArrowRight, Search} from 'lucide-react'
import {catalogLookup,type Match} from './model'

const versionSuffix=/\s*[([][^)\]]*(?:mash[ -]?up|remix|bootleg|sped[ -]?up|slowed|reverb|edit|nightcore|cover|instrumental|satire)[^)\]]*[)\]]\s*$/i

export function titleClues(title:string,version:string):string[] {
  const clean=title.trim().replace(versionSuffix,'').trim()
  const pieces=/^mashup$/i.test(version)?clean.split(/\s+[x×]\s+/i):[clean===title.trim()?'':clean]
  return [...new Set(pieces.map(part=>part.trim()).filter(part=>part.length>=2))].slice(0,3)
}

type SuggestionsProps={
  title:string;version:string;lang:'en'|'fr';originalDisabled:boolean;genreDisabled:boolean
  onOriginal:(value:string)=>void;onGenre:(value:string)=>void
}
type Result={title:string;matches:Match[];unavailable:boolean}

export function CustomSuggestions({title,version,lang,originalDisabled,genreDisabled,onOriginal,onGenre}:SuggestionsProps){
  const [report,setReport]=useState<{key:string;results:Result[]}>()
  const titles=useMemo(()=>titleClues(title,version),[title,version])
  const key=JSON.stringify(titles)
  const country=lang==='fr'?'FR':'US'
  const t=(en:string,fr:string)=>lang==='fr'?fr:en

  useEffect(()=>{
    const queries=titles
    if(!queries.length)return
    let current=true
    void (async()=>{
      const results:Result[]=[]
      for(const title of queries){
        if(!current)return
        try{
          const result=await catalogLookup({title,artist:'',country})
          const seen=new Set<string>()
          const matches=result.matches.filter(match=>{
            if(match.confidence==='Low'||!match.title||!match.artist)return false
            const identity=[match.artist,match.genre].join(' · ').toLowerCase()
            if(seen.has(identity))return false
            seen.add(identity)
            return true
          }).slice(0,4)
          results.push({title,matches,unavailable:!!result.unavailable.length})
        }catch{
          results.push({title,matches:[],unavailable:true})
        }
      }
      if(current)setReport({key:country+key,results})
    })()
    return ()=>{current=false}
  },[key,country,titles])

  if(!version||!title.trim())return null
  const results=report?.key===country+key?report.results:undefined
  return <section className="panel" aria-label={t('Custom track suggestions','Suggestions pour la piste personnalisée')}>
    <h2>{t('Custom track suggestions','Suggestions pour la piste personnalisée')}</h2>
    <p>{t('Possible matches based on the title. Check the credits before using them.','Correspondances possibles selon le titre. Vérifiez les crédits avant de les utiliser.')}</p>
    <a className="subtle inline" href={'https://duckduckgo.com/?q='+encodeURIComponent(title+' song remix credits')} target="_blank" rel="noreferrer"><Search size={15}/>{t('Search the web','Rechercher sur le web')} <ArrowRight size={14}/></a>
    {!!titles.length&&<button className="subtle" disabled={originalDisabled} onClick={()=>onOriginal(titles.join(' / '))}>{t('Use title clues in Original song','Utiliser les indices du titre comme chanson originale')}</button>}
    {!!titles.length&&!results&&<p role="status">{t('Looking for related recordings…','Recherche d’enregistrements associés…')}</p>}
    {results?.map(result=><div className="match" key={result.title}>
      <h3>{result.title}</h3>
      {result.matches.length?result.matches.map(match=><div className="match" key={[match.title,match.artist,match.genre].join('|')}>
        <strong>{match.title} · {match.artist}</strong>
        <small>{match.url?.startsWith('https://')?<a href={match.url} target="_blank" rel="noreferrer">{match.source}</a>:match.source}{match.genre?' · '+match.genre:''}</small>
        {match.genre&&<button className="subtle" disabled={genreDisabled} onClick={()=>onGenre(match.genre!)}>{t('Use genre suggestion','Utiliser le genre suggéré')}</button>}
      </div>):<small>{result.unavailable?t('Some catalogs were unavailable.','Certains catalogues étaient indisponibles.'):t('No related recording found.','Aucun enregistrement associé trouvé.')}</small>}
    </div>)}
  </section>
}
