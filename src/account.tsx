import {useEffect, useState, type FormEvent} from 'react'
import type {Session, SupabaseClient} from '@supabase/supabase-js'

type Mode = 'signin' | 'signup' | 'forgot' | 'recovery'
type Translate = (english:string, french:string)=>string
let connection: Promise<SupabaseClient | null> | undefined
function connect() {
  connection ??= fetch('/api/config', {signal:AbortSignal.timeout(8000)}).then(async response => {
    if (!response.ok) throw Error('Could not load account settings.')
    const {auth} = await response.json()
    if (!auth) {connection = undefined; return null}
    const {createClient} = await import('@supabase/supabase-js')
    return createClient(auth.url, auth.key)
  }).catch(error => {
    connection = undefined
    throw error
  })
  return connection
}
const accountLink = () => new URL('/?account=1', window.location.origin).href

export function Account({t}:{t:Translate}) {
  const [client, setClient] = useState<SupabaseClient | null>()
  const [session, setSession] = useState<Session | null>(null)
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    let unsubscribe: (()=>void) | undefined
    void connect().then(supabase => {
      if (!live) return
      if (!supabase) {
        setClient(null)
        return
      }
      const {data} = supabase.auth.onAuthStateChange((event, current) => {
        if (!live) return
        setSession(current)
        setClient(supabase)
        if (event === 'PASSWORD_RECOVERY') setMode('recovery')
        if (event === 'SIGNED_OUT') setMode('signin')
      })
      unsubscribe = () => data.subscription.unsubscribe()
    }).catch(() => {
      if (live) setClient(null)
    })
    return () => {live = false; unsubscribe?.()}
  }, [attempt])

  const change = (next:Mode) => {
    setMode(next)
    setPassword('')
    setStatus('')
    setError('')
  }

  async function submit(event:FormEvent) {
    event.preventDefault()
    if (!client || busy) return
    setBusy(true)
    setStatus('')
    setError('')
    try {
      if (mode === 'forgot') {
        const {error} = await client.auth.resetPasswordForEmail(email.trim(), {redirectTo:accountLink()})
        if (error) throw error
        setStatus(t('If an account exists, check your email for a reset link.','Si un compte existe, vérifiez vos e-mails.'))
      } else if (mode === 'signup') {
        const {data,error} = await client.auth.signUp({email:email.trim(), password, options:{emailRedirectTo:accountLink()}})
        if (error) throw error
        if (!data.session) setStatus(t('Check your email for a confirmation link.','Vérifiez vos e-mails pour confirmer votre compte.'))
      } else if (mode === 'recovery') {
        const {error} = await client.auth.updateUser({password})
        if (error) throw error
        setMode('signin')
        setStatus(t('Password updated.','Mot de passe modifié.'))
      } else {
        const {error} = await client.auth.signInWithPassword({email:email.trim(), password})
        if (error) throw error
      }
      setPassword('')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('Account request failed.','La demande a échoué.'))
    } finally {setBusy(false)}
  }

  async function signOut() {
    if (!client || busy) return
    setBusy(true)
    setError('')
    setStatus('')
    try {
      const {error} = await client.auth.signOut({scope:'local'})
      if (error) throw error
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('Could not sign out.','Impossible de se déconnecter.'))
    } finally {setBusy(false)}
  }

  return <section className="panel settings-panel account-panel" aria-labelledby="account-title">
    <div><h2 id="account-title">{t('Account','Compte')}</h2>
      <p>{t('Sign in with email. Tracks, artwork, and edits are saved on this device.','Connectez-vous par e-mail. Les pistes, pochettes et modifications sont enregistrées sur cet appareil.')}</p>
    </div>
    {client === undefined ? <p role="status">{t('Loading account settings…','Chargement du compte…')}</p> :
      client === null ? <div><p>{t('Accounts are unavailable on this connection.','Les comptes sont indisponibles sur cette connexion.')}</p><button className="subtle" onClick={()=>{setClient(undefined);setAttempt(value=>value+1)}}>{t('Retry','Réessayer')}</button></div> :
      session && mode !== 'recovery' ? <div className="account-session"><strong>{session.user.email}</strong><button className="subtle" disabled={busy} onClick={()=>void signOut()}>{t('Sign out','Se déconnecter')}</button></div> :
      <form className="account-form" onSubmit={submit}>
        {mode !== 'recovery' && <label>{t('Email','E-mail')}<input name="email" type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)} /></label>}
        {mode !== 'forgot' && <label>{t('Password','Mot de passe')}<input name="password" type="password" autoComplete={mode==='signin'?'current-password':'new-password'} required minLength={mode==='signin'?undefined:8} value={password} onChange={e=>setPassword(e.target.value)} /></label>}
        <div className="action-row">
          <button className="primary" disabled={busy}>{busy?t('Working…','En cours…'):mode==='signup'?t('Create account','Créer un compte'):mode==='forgot'?t('Send reset link','Envoyer le lien'):mode==='recovery'?t('Update password','Modifier le mot de passe'):t('Sign in','Se connecter')}</button>
          {mode==='signin' ? <><button className="subtle" type="button" disabled={busy} onClick={()=>change('signup')}>{t('Create account','Créer un compte')}</button><button className="subtle" type="button" disabled={busy} onClick={()=>change('forgot')}>{t('Forgot password','Mot de passe oublié')}</button></> :
           mode!=='recovery' && <button className="subtle" type="button" disabled={busy} onClick={()=>change('signin')}>{t('Back to sign in','Retour à la connexion')}</button>}
        </div>
      </form>}
    {status && <p role="status">{status}</p>}
    {error && <p className="danger" role="alert">{error}</p>}
  </section>
}
