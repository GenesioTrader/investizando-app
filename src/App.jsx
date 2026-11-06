import { useState, useEffect } from 'react'
import { supabase } from './lib/supabase'

export default function App() {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)

  // Estados de Autenticação
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)
  const [authError, setAuthError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  // Estados dos Ativos e Carteira com Busca Inteligente
  const [listaMaster, setListaMaster] = useState([]) 
  const [carteiraUsuario, setCarteiraUsuario] = useState([]) 
  const [buscaAtivo, setBuscaAtivo] = useState('')
  const [ativoSelecionadoId, setAtivoSelecionadoId] = useState('')
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false)
  
  // Estados do Sorteio (com animação e som viciante)
  const [ativoSorteado, setAtivoSorteado] = useState(null)
  const [animandoSorteio, setAnimandoSorteio] = useState(false)

  // Estados dos Lançamentos Financeiros
  const [lancamentos, setLancamentos] = useState([])
  const [tipoLancamento, setTipoLancamento] = useState('Dividendo')
  const [ativoTickerLancamento, setAtivoTickerLancamento] = useState('')
  const [valorLancamento, setValorLancamento] = useState('')
  const [obsLancamento, setObsLancamento] = useState('')

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (session) {
      buscarDados()
    }
  }, [session])

  async function buscarDados() {
    try {
      const { data: masterData } = await supabase
        .from('ativos_master')
        .select('*')
        .order('ticker', { ascending: true })
      
      if (masterData) {
        setListaMaster(masterData)
      }

      const { data: carteiraData } = await supabase
        .from('usuario_carteira')
        .select('id, ativos_master(id, ticker, nome, tipo)')
        .order('created_at', { ascending: false })

      if (carteiraData) {
        setCarteiraUsuario(carteiraData.map(item => ({
          vinculo_id: item.id,
          ...item.ativos_master
        })))
      }

      const { data: lancData } = await supabase
        .from('lancamentos')
        .select('*')
        .order('created_at', { ascending: false })
      if (lancData) setLancamentos(lancData)

    } catch (error) {
      console.error('Erro ao carregar dados:', error)
    }
  }

  function validarSenhaForte(senha) {
    const temMaiuscula = /[A-Z]/.test(senha)
    const temNumero = /[0-9]/.test(senha)
    const temEspecial = /[^A-Za-z0-9]/.test(senha)
    const temTamanhoMinimo = senha.length >= 6

    if (!temTamanhoMinimo) return 'A senha deve ter pelo menos 6 caracteres.'
    if (!temMaiuscula) return 'A senha deve conter pelo menos uma letra maiúscula.'
    if (!temNumero) return 'A senha deve conter pelo menos um número.'
    if (!temEspecial) return 'A senha deve conter pelo menos um caractere especial (ex: @, #, $, !).'
    return null
  }

  async function handleAuth(e) {
    e.preventDefault()
    setAuthError('')
    setSuccessMessage('')

    if (isRegistering) {
      const erroSenha = validarSenhaForte(password)
      if (erroSenha) {
        setAuthError(erroSenha)
        return
      }

      const { error } = await supabase.auth.signUp({ email, password })
      if (error) {
        setAuthError(error.message)
      } else {
        setSuccessMessage('Conta criada com sucesso! Por favor, acesse seu e-mail para confirmar o cadastro antes de entrar.')
        setIsRegistering(false)
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) setAuthError('E-mail ou senha incorretos, ou e-mail ainda não confirmado.')
    }
  }

  async function handleGoogleLogin() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin
      }
    })
    if (error) setAuthError(error.message)
  }

  const ativosFiltrados = listaMaster.filter(item => 
    item.ticker.toLowerCase().includes(buscaAtivo.toLowerCase()) ||
    item.nome.toLowerCase().includes(buscaAtivo.toLowerCase())
  )

  async function adicionarNaCarteira(e) {
    e.preventDefault()
    if (!ativoSelecionadoId) {
      alert('Selecione um ativo válido clicando na lista de sugestões!')
      return
    }

    const jaExiste = carteiraUsuario.some(item => item.id === ativoSelecionadoId)
    if (jaExiste) {
      alert('Este ativo já faz parte da sua carteira de sorteio!')
      return
    }

    const { error } = await supabase.from('usuario_carteira').insert([{
      user_id: session.user.id,
      ativo_id: ativoSelecionadoId
    }])

    if (!error) {
      setBuscaAtivo('')
      setAtivoSelecionadoId('')
      buscarDados()
    } else {
      alert('Erro ao vincular ativo: ' + error.message)
    }
  }

  async function removerDaCarteira(vinculoId) {
    const { error } = await supabase
      .from('usuario_carteira')
      .delete()
      .eq('id', vinculoId)

    if (!error) {
      setAtivoSorteado(null)
      buscarDados()
    } else {
      alert('Erro ao remover ativo: ' + error.message)
    }
  }

  function tocarSomSucesso() {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)()
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      
      osc.type = 'sine'
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime)
      osc.frequency.exponentialRampToValueAtTime(659.25, audioCtx.currentTime + 0.1)
      osc.frequency.exponentialRampToValueAtTime(783.99, audioCtx.currentTime + 0.2)
      osc.frequency.exponentialRampToValueAtTime(1046.50, audioCtx.currentTime + 0.35)

      gain.gain.setValueAtTime(0.2, audioCtx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.6)

      osc.connect(gain)
      gain.connect(audioCtx.destination)

      osc.start()
      osc.stop(audioCtx.currentTime + 0.6)
    } catch (e) {
      console.log('Áudio não suportado.', e)
    }
  }

  function sortearAtivo() {
    if (carteiraUsuario.length === 0) {
      alert('Adicione pelo menos um ativo à sua carteira de sorteio primeiro!')
      return
    }

    setAnimandoSorteio(true)
    setAtivoSorteado(null)

    setTimeout(() => {
      const randomIndex = Math.floor(Math.random() * carteiraUsuario.length)
      setAtivoSorteado(carteiraUsuario[randomIndex])
      setAnimandoSorteio(false)
      tocarSomSucesso()
    }, 600)
  }

  async function adicionarLancamento(e) {
    e.preventDefault()
    if (!valorLancamento) return
    const { error } = await supabase.from('lancamentos').insert([{
      user_id: session.user.id,
      tipo: tipoLancamento,
      ativo_ticker: ativoTickerLancamento || null,
      valor: parseFloat(valorLancamento),
      observacao: obsLancamento
    }])
    if (!error) {
      setValorLancamento('')
      setObsLancamento('')
      setAtivoTickerLancamento('')
      buscarDados()
    } else {
      alert('Erro ao lançar: ' + error.message)
    }
  }

  if (loading) return <div style={{ textAlign: 'center', marginTop: '50px', fontFamily: 'sans-serif', color: '#64748b' }}>Carregando Investizando...</div>

  // TELA DE LOGIN / CADASTRO
  if (!session) {
    return (
      <div style={{ maxWidth: '400px', margin: '60px auto', padding: '35px', background: '#ffffff', borderRadius: '16px', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.05)', fontFamily: 'sans-serif', border: '1px solid #e2e8f0' }}>
        <h2 style={{ textAlign: 'center', color: '#059669', marginBottom: '4px', fontSize: '26px' }}>Investizando 🚀</h2>
        <p style={{ textAlign: 'center', color: '#64748b', fontSize: '14px', marginBottom: '25px' }}>Controle e aportes inteligentes</p>
        
        {authError && <div style={{ background: '#fef2f2', color: '#dc2626', padding: '12px', borderRadius: '8px', marginBottom: '15px', fontSize: '13px', border: '1px solid #fecaca', lineHeight: '1.4' }}>{authError}</div>}
        {successMessage && <div style={{ background: '#ecfdf5', color: '#047857', padding: '12px', borderRadius: '8px', marginBottom: '15px', fontSize: '13px', border: '1px solid #a7f3d0', lineHeight: '1.4' }}>{successMessage}</div>}

        <button 
          onClick={handleGoogleLogin} 
          type="button" 
          style={{ 
            width: '100%', 
            padding: '12px', 
            background: '#ffffff', 
            color: '#1e293b', 
            border: '1px solid #cbd5e1', 
            borderRadius: '8px', 
            fontWeight: '600', 
            cursor: 'pointer', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            gap: '10px', 
            marginBottom: '16px',
            boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)'
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
          </svg>
          Entrar com Google
        </button>

        <div style={{ display: 'flex', alignItems: 'center', textAlign: 'center', color: '#94a3b8', margin: '20px 0', fontSize: '12px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
          <div style={{ flex: 1, borderBottom: '1px solid #e2e8f0' }}></div>
          <span style={{ padding: '0 12px' }}>ou com e-mail</span>
          <div style={{ flex: 1, borderBottom: '1px solid #e2e8f0' }}></div>
        </div>

        <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <input type="email" placeholder="Seu e-mail" value={email} onChange={e => setEmail(e.target.value)} required style={{ padding: '11px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none' }} />
          <div>
            <input type="password" placeholder="Sua senha" value={password} onChange={e => setPassword(e.target.value)} required style={{ padding: '11px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', width: '100%', boxSizing: 'border-box', outline: 'none' }} />
            {isRegistering && (
              <p style={{ fontSize: '11px', color: '#64748b', marginTop: '6px', lineHeight: '1.4' }}>
                A senha deve conter: mín. 6 caracteres, 1 maiúscula, 1 número e 1 caractere especial.
              </p>
            )}
          </div>
          <button type="submit" style={{ padding: '12px', background: '#059669', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: '600', cursor: 'pointer', fontSize: '15px', marginTop: '4px' }}>
            {isRegistering ? 'Criar Conta' : 'Entrar'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: '22px', fontSize: '14px', color: '#2563eb', cursor: 'pointer', fontWeight: '500' }} onClick={() => { setIsRegistering(!isRegistering); setSuccessMessage(''); setAuthError(''); }}>
          {isRegistering ? 'Já tem uma conta? Faça login' : 'Não tem conta? Cadastre-se'}
        </p>
      </div>
    )
  }

  // DASHBOARD PRINCIPAL
  return (
    <div style={{ maxWidth: '900px', margin: '40px auto', padding: '24px', fontFamily: 'sans-serif', background: '#f8fafc', borderRadius: '16px', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.05)', border: '1px solid #e2e8f0' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '16px', marginBottom: '24px' }}>
        <h1 style={{ color: '#059669', margin: 0, fontSize: '24px', fontWeight: '700' }}>Investizando 📈</h1>
        <button onClick={() => supabase.auth.signOut()} style={{ background: '#fee2e2', color: '#dc2626', border: '1px solid #fecaca', padding: '8px 14px', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '13px' }}>Sair</button>
      </header>

      {/* SORTEADOR DE ATIVOS */}
      <section style={{ background: '#ffffff', padding: '24px', borderRadius: '12px', marginBottom: '24px', border: '1px solid #e2e8f0', position: 'relative', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
        <h2 style={{ fontSize: '18px', color: '#1e293b', marginTop: 0, marginBottom: '16px' }}>🎲 Sorteador de Ativos para Aporte</h2>
        
        {/* Formulário com Autocomplete / Busca Inteligente alinhada à esquerda */}
        <form onSubmit={adicionarNaCarteira} style={{ display: 'flex', gap: '10px', marginBottom: '20px', flexWrap: 'wrap', alignItems: 'center' }}>
          
          <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
            <input 
              type="text"
              placeholder="Digite o ticker ou nome (ex: PETR4, MXRF11, Bitcoin)..."
              value={buscaAtivo}
              onChange={e => {
                setBuscaAtivo(e.target.value)
                setMostrarSugestoes(true)
                if (!e.target.value) setAtivoSelecionadoId('')
              }}
              onFocus={() => setMostrarSugestoes(true)}
              style={{ padding: '11px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', width: '100%', boxSizing: 'border-box', fontSize: '14px', outline: 'none' }}
            />

            {/* Lista suspensa perfeitamente alinhada à esquerda */}
            {mostrarSugestoes && buscaAtivo.length > 0 && (
              <ul style={{ 
                position: 'absolute', top: '100%', left: 0, width: '100%', 
                background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '0 0 8px 8px', 
                listStyle: 'none', padding: 0, margin: 0, maxHeight: '180px', overflowY: 'auto', zIndex: 10,
                boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)', textAlign: 'left', boxSizing: 'border-box'
              }}>
                {ativosFiltrados.length > 0 ? (
                  ativosFiltrados.map(item => (
                    <li 
                      key={item.id}
                      onClick={() => {
                        setAtivoSelecionadoId(item.id)
                        setBuscaAtivo(`${item.ticker} - ${item.nome}`)
                        setMostrarSugestoes(false)
                      }}
                      style={{ padding: '10px 14px', cursor: 'pointer', borderBottom: '1px solid #f1f5f9', fontSize: '14px', textAlign: 'left', color: '#334155' }}
                      onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                      onMouseLeave={e => e.currentTarget.style.background = '#ffffff'}
                    >
                      <strong>{item.ticker}</strong> - {item.nome} <span style={{ color: '#94a3b8', fontSize: '12px' }}>({item.tipo})</span>
                    </li>
                  ))
                ) : (
                  <li style={{ padding: '12px', color: '#94a3b8', fontSize: '14px', textAlign: 'center' }}>Nenhum ativo encontrado</li>
                )}
              </ul>
            )}
          </div>

          <button type="submit" style={{ padding: '11px 18px', background: '#2563eb', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '14px' }}>
            + Adicionar
          </button>
        </form>

        {/* Lista visual dos ativos na carteira do usuário */}
        <div style={{ marginBottom: '24px' }}>
          <h4 style={{ margin: '0 0 10px 0', color: '#475569', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Ativos na sua Carteira de Sorteio ({carteiraUsuario.length}):</h4>
          {carteiraUsuario.length === 0 ? (
            <p style={{ color: '#94a3b8', fontSize: '13px', fontStyle: 'italic', margin: 0 }}>Nenhum ativo selecionado ainda. Pesquise e adicione acima!</p>
          ) : (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {carteiraUsuario.map(item => (
                <span key={item.vinculo_id} style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', padding: '6px 12px', borderRadius: '20px', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '6px', color: '#334155', fontWeight: '500' }}>
                  <strong>{item.ticker}</strong> <span style={{ color: '#64748b', fontSize: '11px' }}>({item.tipo})</span>
                  <button onClick={() => removerDaCarteira(item.vinculo_id)} style={{ border: 'none', background: 'transparent', color: '#ef4444', fontWeight: 'bold', cursor: 'pointer', padding: 0, fontSize: '14px', display: 'flex', alignItems: 'center' }}>✕</button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Botão de Sorteio com Efeito Visual e Sonoro Viciante */}
        <button 
          onClick={sortearAtivo} 
          disabled={animandoSorteio}
          style={{ 
            padding: '14px 24px', 
            background: animandoSorteio ? '#94a3b8' : 'linear-gradient(135deg, #7c3aed, #4f46e5)', 
            color: '#fff', 
            border: 'none', 
            borderRadius: '10px', 
            fontWeight: 'bold', 
            fontSize: '16px', 
            cursor: animandoSorteio ? 'not-allowed' : 'pointer', 
            width: '100%',
            boxShadow: '0 4px 12px rgba(124, 58, 237, 0.3)',
            transition: 'all 0.2s ease',
            letterSpacing: '0.3px'
          }}
        >
          {animandoSorteio ? '🎲 Sorteando o próximo aporte...' : '✨ Sortear Ativo para Comprar Agora!'}
        </button>

        {ativoSorteado && (
          <div style={{ 
            marginTop: '20px', 
            padding: '20px', 
            background: 'linear-gradient(135deg, #fffbeb, #fef3c7)', 
            border: '1px solid #f59e0b', 
            borderRadius: '12px', 
            textAlign: 'center',
            boxShadow: '0 4px 12px rgba(245, 158, 11, 0.15)'
          }}>
            <span style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: '#b45309', letterSpacing: '1px' }}>🎯 O Vencedor do Aporte de Hoje é:</span>
            <h2 style={{ margin: '8px 0 4px 0', color: '#78350f', fontSize: '30px', fontWeight: '800' }}>{ativoSorteado.ticker}</h2>
            <p style={{ margin: 0, color: '#92400e', fontSize: '15px', fontWeight: '600' }}>{ativoSorteado.nome} <span style={{ fontSize: '13px', opacity: 0.8, fontWeight: 'normal' }}>({ativoSorteado.tipo})</span></p>
          </div>
        )}
      </section>

      {/* LANÇAMENTOS FINANCEIROS */}
      <section style={{ background: '#ffffff', padding: '24px', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05)' }}>
        <h2 style={{ fontSize: '18px', color: '#1e293b', marginTop: 0, marginBottom: '16px' }}>💰 Lançamentos Financeiros</h2>
        <form onSubmit={adicionarLancamento} style={{ display: 'flex', gap: '10px', marginBottom: '24px', flexWrap: 'wrap' }}>
          <select value={tipoLancamento} onChange={e => setTipoLancamento(e.target.value)} style={{ padding: '11px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', background: '#fff', outline: 'none' }}>
            <option value="Dividendo">Dividendo</option>
            <option value="JCP">JCP</option>
            <option value="Lucro Trade">Lucro Trade</option>
            <option value="Depósito">Depósito</option>
            <option value="Saque">Saque</option>
            <option value="Rentabilidade R$">Rentabilidade R$</option>
            <option value="Rentabilidade %">Rentabilidade %</option>
          </select>
          <input type="text" placeholder="Ticker (Opcional)" value={ativoTickerLancamento} onChange={e => setAtivoTickerLancamento(e.target.value)} style={{ padding: '11px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', width: '130px' }} />
          <input type="number" step="0.01" placeholder="Valor (R$ ou %)" value={valorLancamento} onChange={e => setValorLancamento(e.target.value)} required style={{ padding: '11px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', width: '140px' }} />
          <input type="text" placeholder="Observação (opcional)" value={obsLancamento} onChange={e => setObsLancamento(e.target.value)} style={{ padding: '11px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', flex: 1 }} />
          <button type="submit" style={{ padding: '11px 20px', background: '#059669', color: '#fff', border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: '600', fontSize: '14px' }}>Salvar</button>
        </form>

        <h3 style={{ fontSize: '14px', color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px' }}>Histórico de Lançamentos</h3>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {lancamentos.map(l => (
            <li key={l.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 14px', borderBottom: '1px solid #f1f5f9', fontSize: '14px', alignItems: 'center' }}>
              <span style={{ color: '#334155' }}><strong>{l.tipo}</strong> {l.ativo_ticker ? `(${l.ativo_ticker})` : ''} <span style={{ color: '#64748b' }}>- {l.observacao || 'Sem obs'}</span></span>
              <span style={{ fontWeight: '600', color: l.tipo === 'Saque' ? '#dc2626' : '#059669' }}>
                {l.tipo === 'Rentabilidade %' ? `${l.valor}%` : `R$ ${Number(l.valor).toFixed(2)}`}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}