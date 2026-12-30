import Creatine from './components/Creatine'
import CardioFinish from './components/CardioFinish'
import {attachCardio} from './lib/cardioFinish'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ChartColumn,
  House,
  Utensils,
  Ellipsis,
  ListChecks,
  CheckCircle2,
  Dumbbell,
  History,
  Hourglass,
  Link2,
  Medal,
  Pause,
  Play,
  RotateCcw,
  Settings,
  SkipBack,
  SkipForward,
  Trash2,
  Trophy,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react'
import {
  builtinPlans,
  TYPE_META,
  imageFor,
  imageFocusFor,
  movementGuideFor,
  timedSeconds,
  videoKey,
  emptyPlan,
  duplicatePlan,
  makeId,
  generatePlan,
  PROGRAM_TEMPLATES,
  youtubeSearchUrl,
  parseSets,
} from './lib/plans'
import VideoPlayer from './components/VideoPlayer'
import { ExercisePreview } from './components/SessionMedia'
import { animationFor } from './components/ExerciseFigure'
import SetLogger from './components/SetLogger'
import ExerciseSheet from './components/ExerciseSheet'
import WorkoutOverview from './components/WorkoutOverview'
import SettingsSheet from './components/SettingsSheet'
import {
  comebackOf,
  draftFor,
  entriesFor,
  fmtSet,
  isLoggable,
  isRecord,
  lastEntry,
  loadLog,
  saveLog,
  suggestion,
  targetRange,
  upsertEntry,
  usesWeight,
  volumeOf,
} from './lib/logStore'
import Builder from './components/Builder'
import Generator from './components/Generator'
import CustomTimer from './components/CustomTimer'
import ProgressCalendar, { dateKey } from './components/ProgressCalendar'
import { ensureAudio, tick, signal, vibrate } from './lib/audio'
import BrandMark from './components/BrandMark'
import TimerRing from './components/TimerRing'
import FinishSummary from './components/FinishSummary'
import { exerciseVideoFor } from './lib/exerciseVideos'
import SessionMedia from './components/SessionMedia'
import { takeUpdatePosition } from './lib/appUpdates'
import { mergeLiveValue } from './lib/cloudMerge'
import CloudSyncIndicator from './components/CloudSyncIndicator'
import ExerciseTechnique from './components/ExerciseTechnique'
import ExerciseList from './components/ExerciseList'
import ProgramPicker from './components/ProgramPicker'
import ProfileSwitcher from './components/ProfileSwitcher'
import { orderedIndices, orderSignature, moveSessionBlock } from './lib/sessionOrder'
import HomeStudio from './components/HomeStudio'
import Nutrition from './components/Nutrition'
import MoreStudio from './components/MoreStudio'
import { JOURNAL, NUTRITION_KEY, NUTRITION_GOALS_KEY, readNutrition, dailyMeals, totals, saveMeal, removeMeal } from './lib/nutrition'
import { ENERGY_ID, ENERGY_MODES, energyPlan, workSecondsFor } from './lib/energyPlan'
import { CORE_SPECIAL_ID, coreSpecial } from './lib/coreSpecial'
import { nextDueDay } from './lib/schedule'
import { smartContext, buildSmartPlan } from './lib/smartTraining'
import { strengthVersion } from './lib/dumbbellWeek'
import { showWeeklyScreen, WEEK_PLAN_KEY, loadWeekPlans, refreshFlexPreview, weeklyContext, buildWeeklyPlan } from './lib/weeklyTraining'
import { prescription } from './lib/liftPrescription'
import TrainingFocus from './components/TrainingFocus'
import WeeklyPlanner, { NextSessions } from './components/WeeklyPlanner'
import { COUNTDOWN_FROM, coachEnabled, countWord, say, setCoachEnabled, unlockCoach } from './lib/coach'
import { newlyUnlocked } from './lib/achievements'
import { workoutMuscles } from './lib/muscles'
import { afterRest, partnerAfter, supersetLabel, upcoming } from './lib/superset'
import { loadBody, removeBody, saveBody, upsertBody } from './lib/bodyStore'
import ConnieMovement from './components/ConnieMovement'
import BodyCard from './components/BodyCard'
import { isMaintenance, fitnessBadge } from './lib/fitnessGoals'
import { prefetchMedia } from './lib/backup'
import {
  STORAGE_KEY,
  CUSTOM_KEY,
  VIDEOS_KEY,
  HISTORY_KEY,
  SESSION_KEY,
  THEME_KEY,
  GOAL_KEY,
  loadGoal,
  weekCountOf,
  loadTheme,
  loadSession,
  sessionElapsed,
  formatDuration,
  loadState,
  loadCustomPlans,
  loadVideos,
  loadHistory,
  persist,
  SETS_KEY,
  GEAR_KEY,
  loadGear,
  ownerOfEntry,
} from './lib/storage'

const PAUSE_PRESETS = [30, 60, 90]
const WORK_PRESETS = [20, 30, 45, 60, 90]
const APP_VERSION = __APP_VERSION__
// Keep elapsed-time ticks local. Other tabs and the weekly planner don't need a one-second repaint.
function SessionClock({session}) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!session?.running) return
    const update = () => setNow(Date.now())
    update()
    const id = window.setInterval(update, 1000)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', update)
    }
  }, [session])
  const elapsed = session ? sessionElapsed(session, now) : 0
  return <span className={`sessionClock${session?.running ? ' live' : ''}`}>
    <Hourglass size={15} /> {formatDuration(elapsed)}
  </span>
}

export default function App() {
  const [saved] = useState(loadState)
  const [customPlans, setCustomPlans] = useState(()=>refreshFlexPreview(loadCustomPlans(),saved,dateKey(),builtinPlans.rene))
  const [videos, setVideos] = useState(loadVideos)
  const [history, setHistory] = useState(loadHistory)
  const [weekPlans, setWeekPlans] = useState(loadWeekPlans)
  const [energyMode, setEnergyMode] = useState(() => { try { const m = localStorage.getItem('fitflow-energy-mode-v1'); return Object.hasOwn(ENERGY_MODES,m) ? m : 'normal' } catch { return 'normal' } })
  const energyPreset = energyPlan(energyMode)
  const allPlans = { ...builtinPlans, ...customPlans, [ENERGY_ID]: energyPreset, [CORE_SPECIAL_ID]: coreSpecial }

  const savedPerson = allPlans[saved.person] ? saved.person : 'connie'
  const savedDayIndex = Math.min(
    Math.max(Number(saved.dayIndex) || 0, 0),
    allPlans[savedPerson].days.length - 1,
  )
  const savedBaseSteps = allPlans[savedPerson].days[savedDayIndex].steps
  const savedOrder = saved.order?.key === savedPerson+':'+savedDayIndex ? saved.order : null
  const savedSteps = orderedIndices(savedBaseSteps,savedOrder).map(i=>savedBaseSteps[i])
  const savedStepIndex = Math.min(
    Math.max(Number(saved.stepIndex) || 0, 0),
    savedSteps.length - 1,
  )
  const initialStep = savedSteps[savedStepIndex]
  const initialWork = workSecondsFor(initialStep, timedSeconds)

  const [view, setView] = useState('train')
  const [returnTo] = useState(takeUpdatePosition)
  const [tab, setTab] = useState(() => {
    try {
      const t = returnTo?.tab || new URLSearchParams(window.location.search).get('tab')
      return ['heute','training','uebungen','timer','fortschritt','ernaehrung','mehr'].includes(t) ? t : (saved.overview === false || Number(saved.stepIndex)>0 || Object.keys(saved.doneSteps||{}).length || new URLSearchParams(window.location.search).get('action')==='train' ? 'training' : 'heute')
    } catch {
      return 'heute'
    }
  })
  const initialOwner = builtinPlans[savedPerson] ? savedPerson : (allPlans[savedPerson]?.owner || 'connie')
  const [builderOwner, setBuilderOwner] = useState(initialOwner)
  const [person, setPerson] = useState(savedPerson)
  // Reopen the weekly overview by default, even if a different plan was last viewed.
  const [alternateProgram,setAlternateProgram]=useState(null)
  function chooseProgram(key){
    setAlternateProgram(key)
    setPerson(key)
  }
  const [dayIndex, setDayIndex] = useState(savedDayIndex)
  const [stepIndex, setStepIndex] = useState(savedStepIndex)
  const [sessionOrder,setSessionOrder] = useState(savedOrder)
  const [phase, setPhase] = useState(saved.overview === false && ['rest','done'].includes(saved.phase) ? saved.phase : 'work')
  const [running, setRunning] = useState(false)
  const [seconds, setSeconds] = useState(saved.overview === false && saved.phase==='rest' ? Math.max(0, Number(saved.restOverride || initialStep?.restSec || saved.pauseSeconds)||60) : (initialWork ?? 0))
  const [workSeconds, setWorkSeconds] = useState(initialWork != null ? initialWork : 0)
  const [restOverride, setRestOverride] = useState(saved.restOverride || null)
  const [pauseSeconds, setPauseSeconds] = useState(saved.pauseSeconds || 60)
  const [showVideo, setShowVideo] = useState(false)
  const [imageMode, setImageMode] = useState('anim')
  const [linkTarget, setLinkTarget] = useState(null)
  const [confirmKey, setConfirmKey] = useState(null)
  const [generatorOpen, setGeneratorOpen] = useState(false)
  const [setIndex, setSetIndex] = useState(() => saved.overview === false ? Math.max(0,Math.floor(Number(saved.setIndex)||0)) : 0)
  const [doneSteps, setDoneSteps] = useState(() => saved.doneSteps || {})
  const [setsOverrides, setSetsOverrides] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SETS_KEY) || '{}') }
    catch { return {} }
  })
  const [setsDone, setSetsDone] = useState(() => Number(saved.setsDone) || 0)
  const [theme, setTheme] = useState(loadTheme)
  const [session, setSession] = useState(loadSession)
  const [confirmRestart, setConfirmRestart] = useState(false)
  const [log, setLog] = useState(loadLog)
  const [sessionLog, setSessionLog] = useState(() => saved.sessionLog || {})
  const [prs, setPrs] = useState(() => saved.prs || [])
  const [draft, setDraft] = useState(null)
  const [overview, setOverview] = useState(() => {
    return !(Number(saved.stepIndex) > 0 || Object.keys(saved.doneSteps || {}).length > 0 || saved.overview === false)
  })
  const [sheetStep, setSheetStep] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [goal, setGoal] = useState(loadGoal)
  const [voiceOn, setVoiceOn] = useState(coachEnabled)
  const [gear, setGear] = useState(loadGear)
  const [body, setBody] = useState(loadBody)
  const [movement,setMovement] = useState(()=>readNutrition('fitflow-movement-v1'))
  useEffect(()=>{persist('fitflow-movement-v1',movement)},[movement])
  const [journal,setJournal] = useState(()=>readNutrition(JOURNAL))
  useEffect(()=>{persist(JOURNAL,journal)},[journal])
  function recordFood(entry) {
    const id=entry.id || makeId()
    setJournal(old=>old[id] && old[id].owner!==currentOwner ? old : {...old,[id]:{...entry,id,owner:currentOwner,updatedAt:new Date().toISOString()}})
  }
  const [nutrition,setNutrition] = useState(()=>readNutrition())
  const [nutritionGoals,setNutritionGoals] = useState(()=>readNutrition(NUTRITION_GOALS_KEY))
  useEffect(()=>{
    const setters = new Map([
      [NUTRITION_KEY,setNutrition], [NUTRITION_GOALS_KEY,setNutritionGoals], [JOURNAL,setJournal], ['fitflow-movement-v1',setMovement],
      [HISTORY_KEY,setHistory], ['fitflow-log-v1',setLog], ['fitflow-body-v1',setBody],
      [WEEK_PLAN_KEY,setWeekPlans], [CUSTOM_KEY,setCustomPlans], [VIDEOS_KEY,setVideos],
    ])
    const receive = (key,value)=>{
      if (value!=null) setters.get(key)?.(current=>mergeLiveValue(key,current,value))
    }
    const imported = e=>receive(e.detail.key,e.detail.value)
    const otherTab = e=>{if(e.storageArea===localStorage)receive(e.key,e.newValue)}
    window.addEventListener('fitflow-import', imported)
    window.addEventListener('storage', otherTab)
    return ()=>{
      window.removeEventListener('fitflow-import',imported)
      window.removeEventListener('storage',otherTab)
    }
  },[])
  const [newBadges, setNewBadges] = useState([])
  const endsAtRef = useRef(null)

  const wakeLockRef = useRef(null)
  const skipPersonReset = useRef(true)

  const plan = allPlans[person]
  const currentOwner = plan.builtin ? person : (plan.owner || 'connie')
  const activeWorkout = !overview && phase !== 'done'
  const liveRef = useRef(null)
  useEffect(() => {
    if (activeWorkout && tab === 'training') liveRef.current?.scrollIntoView({block:'start'})
  }, [activeWorkout, tab, stepIndex, phase])
  const day = plan.days[dayIndex] || plan.days[0]
  const baseSteps = day.steps
  const orderKey = person+':'+dayIndex
  const orderIndices = orderedIndices(baseSteps, sessionOrder?.key===orderKey ? sessionOrder : null)
  const steps = orderIndices.map(i=>baseSteps[i])
  const currentStep = steps[stepIndex] || steps[steps.length - 1]
  const restDuration = currentStep.restSec ? (restOverride || currentStep.restSec) : pauseSeconds
  const parsedWork = workSecondsFor(currentStep, timedSeconds)
  const isTimed = parsedWork != null
  const meta = TYPE_META[currentStep.type]
  const TypeIcon = meta.icon

  const imagePerson = currentOwner
  const currentImage = imageFor(currentStep, imagePerson)
  const currentImageFocus = imageFocusFor(currentStep, imagePerson)
  const currentGuide = movementGuideFor(currentStep, imagePerson)
  const hasAnim = Boolean(animationFor(currentStep))
  const programId = person
  const stepVideo = currentStep.video || videos[videoKey(programId, dayIndex, currentStep)] || null
  const hasVideo = (item) => Boolean(exerciseVideoFor(item) || item.video || videos[videoKey(programId, dayIndex, item)])

  const parsed = parseSets(currentStep.reps)
  const defaultSets = parsed.isSet ? parsed.sets : 1
  const setsKey = (name) => `${programId}:${dayIndex}:${name}${person === ENERGY_ID ? ':' + energyMode : ''}`
  const effectiveSets = setsOverrides[setsKey(currentStep.name)] || defaultSets
  const setsOf = (j) => {
    const target = steps[j]
    if (!target) return 0
    const p = parseSets(target.reps)
    return setsOverrides[setsKey(target.name)] || (p.isSet ? p.sets : 1)
  }
  const superset = supersetLabel(steps, stepIndex)

  const doneCount = phase === 'done' ? steps.length : Object.values(doneSteps).filter(Boolean).length
  const progress = Math.min(100, Math.round((doneCount / steps.length) * 100))
  const phaseLabel = phase === 'done' ? 'Fertig' : phase === 'rest' ? (setIndex < effectiveSets - 1 ? 'Satzpause' : 'Pause') : meta.label
  const showTimer = phase === 'rest' || (phase === 'work' && isTimed)
  const isSetRest = phase === 'rest' && setIndex < effectiveSets - 1
  const restEnded = phase === 'rest' && seconds === 0 && !running
  const sessionKey = `${person}:${dayIndex}`
  const currentSession = session.key === sessionKey ? session : null
  const completedExercises = Object.values(doneSteps).filter((value) => value === true).length
  const nextUp = (() => {
    if (phase === 'done') return null
    if (currentStep.type === 'warmup') {
      return steps[stepIndex + 1]
        ? { kind: 'step', label: steps[stepIndex + 1].name, step: steps[stepIndex + 1] }
        : { kind: 'finish', label: 'Training abschließen' }
    }
    const up = upcoming(steps, stepIndex, setIndex, setsOf)
    if (up.kind === 'finish') return { kind: 'finish', label: 'Training abschließen' }
    if (up.kind === 'set') return { kind: 'set', label: `Satz ${up.set + 1} von ${effectiveSets}`, step: currentStep }
    if (up.kind === 'partner') return { kind: 'partner', label: steps[up.step].name, sub: `Supersatz – direkt weiter, Satz ${up.set + 1}`, step: steps[up.step] }
    if (up.kind === 'round') return { kind: 'round', label: steps[up.step].name, sub: `Nach der Pause: Runde ${up.set + 1}`, step: steps[up.step] }
    return { kind: 'step', label: steps[up.step].name, step: steps[up.step] }
  })()
  const personalHistory = useMemo(() => history.filter(entry => ownerOfEntry(entry, customPlans) === currentOwner),
    [history, customPlans, currentOwner])
  const maintenance = isMaintenance(currentOwner)
  const lastWorkout = personalHistory[personalHistory.length - 1]
  const [today,setToday] = useState(()=>dateKey())
  useEffect(()=>{
    const refresh=()=>setToday(dateKey())
    const midnight=new Date()
    midnight.setHours(24,0,0,0)
    const timer=window.setTimeout(refresh,Math.max(1,midnight.getTime()-Date.now()+50))
    document.addEventListener('visibilitychange',refresh)
    return ()=>{
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange',refresh)
    }
  },[today])
  const finishEntry = tab==='training' ? personalHistory.find(e=>e.key===today+':'+sessionKey) : lastWorkout
  const cardioPanel = !activeWorkout && !(maintenance && finishEntry?.weeklyFor) && finishEntry?.date===today && finishEntry.owner===currentOwner && finishEntry.key && (
    <CardioFinish key={finishEntry.key} entry={finishEntry} onSave={seconds=>{
      const stamp=new Date().toISOString()
      setHistory(rows=>attachCardio(rows,finishEntry.key,currentOwner,seconds,stamp))
    }}/>
  )
  const loggable = phase === 'work' && isLoggable(currentStep)
  const weighted = usesWeight(currentStep)
  const lastLog = loggable ? lastEntry(log, currentOwner, currentStep.name, today) : null
  const comeback = loggable ? comebackOf(log, currentOwner, currentStep.name, today) : null
  const options = {dumbbells:gear.dumbbells,required:effectiveSets}
  const sug = loggable ? suggestion(lastLog, targetRange(currentStep.reps), currentStep, comeback, currentOwner, options) : null
  const draftKey = `${sessionKey}:${stepIndex}:${setIndex}`
  const currentDraft = draft?.key === draftKey
    ? draft
    : { key: draftKey, ...draftFor({ options, log, owner: currentOwner, step: currentStep, setIndex, today, sessionSets: sessionLog[stepIndex] }) }
  const sessionVolume = Object.values(sessionLog).reduce((n, sets) => n + volumeOf(sets || []), 0)
  const weekCount = weekCountOf(personalHistory)
  const weekly = useMemo(() => {
    if (!['rene','connie'].includes(currentOwner)) return null
    return weeklyContext({
      owner:currentOwner, today, history:personalHistory, customPlans, basePlan:builtinPlans[currentOwner],
      log, ownerOf:e=>ownerOfEntry(e,customPlans), preference:weekPlans[currentOwner]
    })
    // Returning from Statistics must also refresh soreness feedback stored by MuscleMap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentOwner, today, personalHistory, customPlans, log, weekPlans, tab])
  const personalPlan = weekly?.enabled
  const planGoal = weekly?.enabled ? weekly.goal : goal
  const dueDay = plan.builtin && weekly?.resetRegular ? 0 : nextDueDay(history, person, plan.days.length)
  const weeklyStartBlocked = Boolean(plan.weeklyFor && (
    !weekly?.enabled || weekly.remaining===0 || plan.weeklyFor.week!==weekly.monday ||
    plan.weeklyFor.date!==today || today<weekly.earliest || Boolean(plan.weeklyFor.flex)!==weekly.flex ||
    plan.weeklyFor.target!==weekly.target || plan.weeklyFor.slot!==weekly.completed.length+1 ||
    (currentOwner==='rene' && plan.version!==strengthVersion)
  ))
  const smart = activeWorkout || weekly?.enabled ? null : smartContext({
    owner:currentOwner, basePlan:builtinPlans[currentOwner], history:personalHistory,
    today, goal, resetRegular:weekly?.resetRegular,
  })

  // Kurzbefehle vom Homescreen: Parameter nach dem Start wieder aus der Adresse entfernen
  useEffect(() => {
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname)
  }, [])

  // Bilder des aktuellen Tages vorab laden, damit das Training auch offline klappt
  useEffect(() => {
    prefetchMedia(steps.flatMap((step) => [imageFor(step, imagePerson), movementGuideFor(step, imagePerson)]))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person, dayIndex])

  useEffect(() => {
    persist(STORAGE_KEY, { person, dayIndex, stepIndex, setIndex, phase, pauseSeconds, restOverride, doneSteps, setsDone, sessionLog, prs, overview, order:sessionOrder })
  }, [person, dayIndex, stepIndex, setIndex, phase, pauseSeconds, restOverride, doneSteps, setsDone, sessionLog, prs, overview, sessionOrder])
  useEffect(() => { saveLog(log) }, [log])
  useEffect(() => { persist(GOAL_KEY, String(goal)) }, [goal])
  useEffect(() => { persist(SESSION_KEY, session) }, [session])
  useEffect(() => { persist(CUSTOM_KEY, customPlans) }, [customPlans])
  useEffect(() => { persist(VIDEOS_KEY, videos) }, [videos])
  useEffect(() => { persist(HISTORY_KEY, history) }, [history])
  useEffect(() => { persist(WEEK_PLAN_KEY, weekPlans) }, [weekPlans])
  useEffect(() => {
    if (!activeWorkout && plan.weeklyFor && plan.weeklyFor.week !== weekly?.monday) setPerson(currentOwner)
  }, [activeWorkout, plan.weeklyFor, weekly?.monday, currentOwner])
  useEffect(() => { persist(SETS_KEY, setsOverrides) }, [setsOverrides])
  useEffect(() => { persist(GEAR_KEY, gear) }, [gear])
  useEffect(() => { saveBody(body) }, [body])
  useEffect(() => { persist(NUTRITION_KEY,nutrition) }, [nutrition])
  useEffect(() => { persist(NUTRITION_GOALS_KEY,nutritionGoals) }, [nutritionGoals])

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: dark)')
    function apply() {
      const resolved = theme === 'system' ? (media?.matches ? 'dark' : 'light') : theme
      document.documentElement.dataset.theme = resolved
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', resolved === 'dark' ? '#0f1513' : '#2f7667')
    }
    apply()
    persist(THEME_KEY, theme)
    if (theme !== 'system' || !media) return undefined
    media.addEventListener?.('change', apply)
    return () => media.removeEventListener?.('change', apply)
  }, [theme])


  function setClock(value, run) {
    setSeconds(value)
    endsAtRef.current = run ? Date.now() + value * 1000 : null
  }

  function startSession() {
    const now = Date.now()
    setSession((prev) => {
      if (prev.key === sessionKey && prev.running) return prev
      const base = prev.key === sessionKey ? prev.elapsedMs : 0
      return { key: sessionKey, startedAt: now, elapsedMs: base, running: true }
    })
  }

  function stopSession() {
    const now = Date.now()
    const total = session.key === sessionKey ? sessionElapsed(session, now) : 0
    setSession({ key: sessionKey, startedAt: null, elapsedMs: total, running: false })
    return total
  }

  function resetSession() {
    setSessionOrder(null)
    setSession({ key: null, startedAt: null, elapsedMs: 0, running: false })
    setSetsDone(0)
    setSessionLog({})
    setPrs([])
    setDraft(null)
    setOverview(true)
    setNewBadges([])
  }

  function toggleVoice(value = !voiceOn) {
    setCoachEnabled(value)
    setVoiceOn(value)
    if (value) {
      unlockCoach()
      say('Drei. Zwei. Eins.', { interrupt: true })
    }
  }

  function startWorkout() {
    if (weeklyStartBlocked) {
      openTab('heute')
      return
    }
    ensureAudio()
    unlockCoach()
    setOverview(false)
    startSession()
    enterWork(0)
  }

  function recordSet() {
    const set = { w: currentDraft.w, r: currentDraft.r }
    if (currentDraft.f) set.f = currentDraft.f
    const sets = [...(sessionLog[stepIndex] || [])]
    sets[setIndex] = set
    const nextSessionLog = { ...sessionLog, [stepIndex]: sets }
    setSessionLog(nextSessionLog)
    const previous = entriesFor(log, currentOwner, currentStep.name).filter((e) => e.date !== today)
    const earlierToday = sets.slice(0, setIndex).filter(Boolean)
    const beatsToday = earlierToday.every((s) => (set.w > 0 ? set.w > s.w || (set.w === s.w && set.r > s.r) : set.r > s.r))
    if (!maintenance && !plan.smartFor && isRecord(previous, set) && beatsToday) {
      setPrs((list) => [...list.filter((p) => p.name !== currentStep.name), { name: currentStep.name, text: fmtSet(set) }])
      signal('record')
    }
    setLog((prev) => upsertEntry(prev, currentOwner, currentStep.name, today, sets, plan.name))
    return nextSessionLog
  }


  function enterWork(nextStepIndex, nextSetIndex = 0, sourceSteps = steps) {
    const target = sourceSteps[nextStepIndex]
    const work = workSecondsFor(target, timedSeconds)
    setStepIndex(nextStepIndex)
    setSetIndex(nextSetIndex)
    setPhase('work')
    setRunning(false)
    setClock(work != null ? work : 0, false)
    setWorkSeconds(work != null ? work : 0)
    setShowVideo(false)
    setImageMode('anim')
  }

  function completeExercise() {
    ensureAudio()
    startSession()
    vibrate(35)
    if (currentStep.type === 'warmup') {
      advanceAfterRest()
      return
    }
    setSetsDone((value) => value + 1)
    const nextSessionLog = loggable ? recordSet() : sessionLog
    const partner = partnerAfter(steps, stepIndex, setIndex, setsOf)
    if (partner) {
      // Supersatz: ohne Pause direkt zur Partner-Übung
      signal('rest-end')
      enterWork(partner.step, partner.set)
      return
    }
    const next = afterRest(steps, stepIndex, setIndex, setsOf)
    if (next.step == null) {
      const done = doneFrom(next.done)
      setDoneSteps((prev) => ({ ...prev, ...done }))
      finishWorkout(1, nextSessionLog, done)
      return
    }
    setRestOverride(null)
    setPhase('rest')
    setClock(currentStep.restSec || pauseSeconds, true)
    setRunning(true)
    setShowVideo(false)
  }

  function doneFrom(list) {
    return Object.fromEntries(list.map((i) => [i, doneSteps[i] === 'skipped' ? 'skipped' : true]))
  }

  function finishWorkout(extraSets = 0, finalLog = sessionLog, doneOverride = { [stepIndex]: true }) {
    const durationMs = stopSession()
    const done = { ...doneSteps, ...doneOverride }
    const muscles = workoutMuscles(steps, done, finalLog, (step) => setsOverrides[`${programId}:${dayIndex}:${step.name}`])
    const volume = Object.values(finalLog).reduce((n, sets) => n + volumeOf(sets || []), 0)
    const completedDate = dateKey()
    const completionKey = `${completedDate}:${person}:${dayIndex}`
    const entry = {
      key: completionKey,
      date: completedDate,
      completedAt: new Date().toISOString(),
      programId: person,
      owner: currentOwner,
      programName: plan.name,
      planVersion: plan.version || null,
      dayIndex,
      dayName: day.title,
      durationSec: Math.round(durationMs / 1000),
      sets: setsDone + extraSets,
      volume: Math.round(volume),
      records: prs.length,
      muscles,
      ...(currentOwner==='rene' ? {performed: steps.filter((s,i)=>['upper','lower','core'].includes(s.type) &&
        (done[i]===true || finalLog[i]?.some(Boolean))).map(s=>s.name)} : {}),
      strengthExercises: steps.filter((s,i)=>['upper','lower','core'].includes(s.type) && done[i]===true).length,
      ...(plan.weeklyFor ? {weeklyFor:plan.weeklyFor} : {}),
      ...(plan.smartFor?.date === completedDate && steps.filter((s,i)=>['upper','lower','core'].includes(s.type) && done[i]===true).length >= 3 ? { smartFor:plan.smartFor } : {}),
    }
    if (!history.some((e) => e.key === completionKey)) setNewBadges(newlyUnlocked(personalHistory, [...personalHistory, entry], planGoal).filter(b => !maintenance || fitnessBadge(b)))
    setHistory((previous) => {
      if (previous.some((e) => e.key === completionKey)) return previous
      return [...previous, entry]
    })
    setPhase('done')
    setRunning(false)
    setClock(0, false)
    signal('done')
  }

  function advanceAfterRest() {
    if (currentStep.type === 'warmup') {
      setDoneSteps((prev) => ({ ...prev, [stepIndex]: true }))
      if (stepIndex < steps.length - 1) enterWork(stepIndex + 1, 0)
      else finishWorkout()
      return
    }
    const next = afterRest(steps, stepIndex, setIndex, setsOf)
    const done = doneFrom(next.done)
    if (next.done.length) setDoneSteps((prev) => ({ ...prev, ...done }))
    if (next.step == null) finishWorkout(0, sessionLog, done)
    else enterWork(next.step, next.set)
  }

  function skipExercise() {
    startSession()
    setDoneSteps((prev) => ({ ...prev, [stepIndex]: 'skipped' }))
    if (stepIndex < steps.length - 1) {
      enterWork(stepIndex + 1, 0)
    } else {
      finishWorkout(0, sessionLog, { [stepIndex]: 'skipped' })
    }
  }

  function previousExercise() {
    if (stepIndex <= 0) return
    const previousIndex = stepIndex - 1
    setDoneSteps((prev) => {
      const next = { ...prev }
      delete next[previousIndex]
      return next
    })
    enterWork(previousIndex, 0)
  }

  function selectDay(index, selectedPlan = allPlans[person]) {
    const firstStep = selectedPlan.days[index].steps[0]
    const work = workSecondsFor(firstStep, timedSeconds)
    setDayIndex(index)
    setStepIndex(0)
    setSetIndex(0)
    setDoneSteps({})
    resetSession()
    setPhase('work')
    setRunning(false)
    setClock(work != null ? work : 0, false)
    setWorkSeconds(work != null ? work : 0)
    setShowVideo(false)
  }

  function changeEnergyMode(mode) {
    if (person !== ENERGY_ID || !overview || !Object.hasOwn(ENERGY_MODES, mode) || mode === energyMode) return
    setEnergyMode(mode)
    try { localStorage.setItem('fitflow-energy-mode-v1',mode) } catch { /* optional preference */ }
    selectDay(dayIndex, energyPlan(mode))
  }

  function reorderExercise(index,direction) {
    if(!activeWorkout)return
    const indices=moveSessionBlock(steps,orderIndices,stepIndex,doneSteps,sessionLog,index,direction)
    if(!indices)return
    setSessionOrder({key:orderKey,signature:orderSignature(baseSteps),indices})
    setSheetStep(null)
  }

  function pickStep(index) {
    if (!activeWorkout && weeklyStartBlocked) return
    if(activeWorkout){
      if(index===stepIndex){setTab('training');setSheetStep(null)}
      else setSheetStep(index)
      return
    }
    unlockCoach()
    setOverview(false)
    startSession()
    enterWork(index)
    setTab('training')
    setSheetStep(null)
  }

  function togglePlay() {
    ensureAudio()
    if (running) {
      setRunning(false)
      endsAtRef.current = null
      return
    }
    const start = seconds > 0 ? seconds : (phase === 'rest' ? restDuration : workSeconds)
    unlockCoach()
    startSession()
    setClock(start, true)
    setRunning(true)
  }

  function changePause(value) {
    if (currentStep.restSec) setRestOverride(value)
    else setPauseSeconds(value)
    if (phase === 'rest') setClock(value, running)
  }

  function changeWork(value) {
    setWorkSeconds(value)
    setClock(value, running)
  }

  function resetPause() {
    setRunning(false)
    setClock(restDuration, false)
  }

  function resetWorkout() {
    setDoneSteps({})
    resetSession()
    setConfirmRestart(false)
    enterWork(0,0,baseSteps)
  }

  function adjustSets(delta) {
    const key = setsKey(currentStep.name)
    const updated = Math.max(1, Math.min(person === ENERGY_ID ? defaultSets : 10, effectiveSets + delta))
    setSetsOverrides((prev) => {
      const next = { ...prev }
      if (updated === defaultSets) delete next[key]
      else next[key] = updated
      return next
    })
    if (updated <= setIndex) setSetIndex(updated - 1)
  }

  function createProgram() {
    const owner = view === 'build' ? builderOwner : currentOwner
    const p = { ...emptyPlan(), owner }
    setBuilderOwner(owner)
    setCustomPlans((cp) => ({ ...cp, [p.id]: p }))
    setPerson(p.id)
    setView('build')
  }

  function duplicateBuiltin(key) {
    const copy = { ...duplicatePlan(builtinPlans[key], key), owner: builderOwner }
    setCustomPlans((cp) => ({ ...cp, [copy.id]: copy }))
    setPerson(copy.id)
    setView('build')
  }

  function updateCurrentPlan(updated) {
    setCustomPlans((cp) => ({ ...cp, [updated.id]: updated }))
  }

  function deleteProgram(key) {
    setConfirmKey(key)
  }

  function confirmDelete() {
    const key = confirmKey
    setCustomPlans((cp) => {
      const next = { ...cp }
      delete next[key]
      return next
    })
    if (person === key) setPerson('connie')
    setConfirmKey(null)
  }

  function runProgram(key) {
    chooseProgram(key)
    setView('train')
    setTab('training')
  }

  function changeWeekTarget(target,repeat=weekly?.repeat) {
    if (activeWorkout || !weekly) return
    const updatedAt=new Date().toISOString()
    setWeekPlans(old=>{
      const previous=old[currentOwner]
      const options=maintenance ? {
        extraSets:previous?.extraSets===true,extraRide:previous?.extraRide===true,
        ...(previous?.cardioBySlot ? {cardioBySlot:previous.cardioBySlot}:{})
      } : {}
      return {...old,[currentOwner]:{...options,week:weekly.monday,target:target==='flex'?2:target,
        flex:target==='flex',...(repeat && target?{repeat:true}:{}),updatedAt}}
    })
    if (plan.weeklyFor || maintenance) setPerson(currentOwner)
    setAlternateProgram(null)
  }

  function changeProgression(key,value){
    if (!maintenance || activeWorkout || !weekly?.enabled || weekly.target!==2 || weekly.flex) return
    const updatedAt=new Date().toISOString()
    setWeekPlans(old=>({...old,connie:{
      ...(old.connie || {week:weekly.monday,target:2,repeat:true,flex:false}),
      [key]:value,updatedAt
    }}))
  }

  function changeCardio(slot,mode,minutes){
    if (!maintenance || activeWorkout || !weekly?.enabled) return
    const updatedAt=new Date().toISOString()
    setWeekPlans(old=>({...old,connie:{
      ...(old.connie || {week:weekly.monday,target:weekly.target,repeat:true,flex:false}),
      cardioBySlot:{...old.connie?.cardioBySlot,[slot]:{mode,minutes}},updatedAt
    }}))
  }

  function openWeekly(date,extras,launchIndex,easy=false) {
    if (activeWorkout || !weekly) return
    const p=buildWeeklyPlan({context:{...weekly,extras,easy},basePlan:builtinPlans[currentOwner],date})
    if(!p)return
    setCustomPlans(cp=>({...cp,[p.id]:p}))
    setPerson(p.id)
    selectDay(0,p)
    if(date===today && Number.isInteger(launchIndex) && p.days[0].steps[launchIndex]){
      ensureAudio()
      unlockCoach()
      // selectDay already reset this session. A second reset would undo the start.
      if (person!==p.id) skipPersonReset.current=true
      setOverview(false)
      setSession({key:p.id+':0',startedAt:Date.now(),elapsedMs:0,running:true})
      enterWork(launchIndex,0,p.days[0].steps)
      openTab('training')
    } else showSession()
  }

  function openSmart(mode, ready) {
    if (activeWorkout || !smart) return
    const p = buildSmartPlan({ context:smart, basePlan:builtinPlans[currentOwner], mode, ready })
    if (!p) return
    setCustomPlans(cp => ({ ...cp, [p.id]:p }))
    setPerson(p.id)
    selectDay(0,p)
    showSession()
  }

  function openGenerator() {
    setGeneratorOpen(true)
  }

  function generateProgram(options) {
    const p = generatePlan({ ...options, owner: builderOwner })
    setCustomPlans((cp) => ({ ...cp, [p.id]: p }))
    setPerson(p.id)
    setView('build')
    setGeneratorOpen(false)
  }

  function addTemplate(template) {
    const p = {
      ...template,
      id: makeId(),
      owner: builderOwner,
      days: JSON.parse(JSON.stringify(template.days)),
    }
    setCustomPlans((cp) => ({ ...cp, [p.id]: p }))
    setPerson(p.id)
    setView('build')
  }

  function saveVideoLink(key, url) {
    setVideos((v) => {
      const next = { ...v }
      const value = (url || '').trim()
      if (value) next[key] = value
      else delete next[key]
      return next
    })
    setLinkTarget(null)
  }

  useEffect(() => {
    if (skipPersonReset.current) {
      skipPersonReset.current = false
      // Beim Öffnen ohne laufendes Training direkt den fälligen Tag zeigen
      if (overview && phase === 'work' && stepIndex === 0 && dueDay !== dayIndex) selectDay(dueDay)
      return
    }
    const fallback = allPlans[person] ? person : 'connie'
    const due = allPlans[fallback].builtin && weekly?.resetRegular ? 0 : nextDueDay(history, fallback, allPlans[fallback].days.length)
    setDayIndex(due)
    setStepIndex(0)
    setSetIndex(0)
    setDoneSteps({})
    resetSession()
    setPhase('work')
    setRunning(false)
    const firstStep = allPlans[fallback].days[due].steps[0]
    const work = workSecondsFor(firstStep, timedSeconds)
    setClock(work != null ? work : 0, false)
    setWorkSeconds(work != null ? work : 0)
    setShowVideo(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person])

  useEffect(() => {
    if (!running || phase === 'done') return
    if (endsAtRef.current == null) endsAtRef.current = Date.now() + seconds * 1000
    const update = () => {
      const remaining = Math.max(0, Math.ceil((endsAtRef.current - Date.now()) / 1000))
      setSeconds(remaining)
    }
    update()
    const id = window.setInterval(update, 250)
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', update)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, phase])

  useEffect(() => {
    if (!running || phase === 'done') return
    if (phase !== 'rest' && !(phase === 'work' && isTimed)) return
    // Letzte Sekunden: laut mitzählen (oder piepen, wenn die Ansage aus ist)
    if (seconds > 0 && seconds <= COUNTDOWN_FROM) {
      if (voiceOn) say(countWord(seconds), { interrupt: true })
      else if (seconds <= 3) tick()
      if (seconds <= 3) vibrate(25)
    }
  }, [seconds, running, phase, isTimed, voiceOn])

  useEffect(() => {
    if (seconds !== 0 || !running) return
    const id = window.setTimeout(() => {
      if (phase === 'work' && isTimed) {
        signal('work-done')
        setRunning(false)
        endsAtRef.current = null
      } else if (phase === 'rest') {
        signal('rest-end')
        setRunning(false)
        endsAtRef.current = null
      }
    }, 200)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds, running])

  useEffect(() => {
    async function acquire() {
      try {
        if ('wakeLock' in navigator) wakeLockRef.current = await navigator.wakeLock.request('screen')
      } catch {
        /* noop */
      }
    }
    function release() {
      try {
        wakeLockRef.current?.release()
        wakeLockRef.current = null
      } catch {
        /* noop */
      }
    }
    if (running) acquire()
    else release()
    return () => release()
  }, [running])

  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible' && running) {
        try {
          if ('wakeLock' in navigator) navigator.wakeLock.request('screen').then((lock) => {
            wakeLockRef.current = lock
          }).catch(() => {})
        } catch {
          /* noop */
        }
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [running])

  const ownerOf = useCallback((entry) => ownerOfEntry(entry, customPlans), [customPlans])
  const todaysMeals=tab==='heute'?dailyMeals(nutrition,currentOwner,today):[]
  const ownerName = builtinPlans[currentOwner]?.name || currentOwner

  const builtinEntries = Object.entries(builtinPlans)
  const customEntries = Object.entries({ ...customPlans, [ENERGY_ID]: energyPreset, [CORE_SPECIAL_ID]: coreSpecial }).filter(([, p]) => (p.owner || 'connie') === currentOwner && !p.weeklyFor)

  const appRef = useRef(null)
  useEffect(()=>{
    if (!returnTo) return
    const id=requestAnimationFrame(()=>{
      if (appRef.current) appRef.current.scrollTop=returnTo.top
      window.scrollTo(0,returnTo.windowTop)
    })
    return ()=>cancelAnimationFrame(id)
  },[returnTo])
  const mayUpdate = !activeWorkout && view==='train' && tab!=='timer' && !(phase==='done' && tab==='training')
  useEffect(()=>{
    function showReminder(event){
      if(event.data==='creatine' && currentOwner==='rene'){
        setView('train')
        setTab('heute')
        window.scrollTo(0,0)
      }
    }
    navigator.serviceWorker?.addEventListener('message',showReminder)
    return ()=>navigator.serviceWorker?.removeEventListener('message',showReminder)
  },[currentOwner])
  const scrollHome = () => {
    appRef.current?.scrollTo(0,0)
    window.scrollTo(0,0)
  }
  const openTab = (key) => { if(!['training','uebungen'].includes(key) && !activeWorkout)setAlternateProgram(null); setView('train'); setTab(key); scrollHome() }
  const sessionRef = useRef(null)
  function showSession() {
    openTab('training')
    if (!activeWorkout) requestAnimationFrame(() => {
      sessionRef.current?.focus({preventScroll:true})
      sessionRef.current?.scrollIntoView({block:'start'})
    })
  }
  const openPrograms = () => { if(activeWorkout)return;setBuilderOwner(currentOwner);setView('build');scrollHome() }
  const switchProfile = (key) => { if(!activeWorkout && key!==currentOwner){setAlternateProgram(null);setPerson(key)} }
  const nextSessions = weekly?.enabled && plan.weeklyFor && phase !== 'done'
    ? <NextSessions context={weekly} plan={plan} history={personalHistory} pauseSeconds={pauseSeconds}/>
    : null
  const displayReps = personalPlan && plan.weeklyFor ? step=>prescription(step,log,weekly,gear.dumbbells) : null
  const focusedTraining = ['training','uebungen'].includes(tab) && overview && phase!=='done' && showWeeklyScreen({owner:currentOwner,enabled:personalPlan,builtin:plan.builtin,weeklyFor:plan.weeklyFor,alternate:alternateProgram===person})
  const picker = tab==='training' && !activeWorkout && phase!=='done' && <ProgramPicker
    plan={plan}
    person={person}
    owner={currentOwner}
    builtinEntries={builtinEntries}
    compact={focusedTraining}
    planner={!focusedTraining && weekly && !(maintenance && personalPlan) && <WeeklyPlanner key={currentOwner+weekly.monday} prepared={plan} context={weekly} onTarget={changeWeekTarget} onCardio={changeCardio} onProgression={changeProgression} onPrepare={openWeekly} history={personalHistory} pauseSeconds={pauseSeconds}/>}
    showProfiles={false}
    customEntries={customEntries}
    dayIndex={dayIndex}
    dueDay={dueDay}
    onPerson={chooseProgram}
    onNewProgram={createProgram}
    onDay={selectDay}
    energyMode={energyMode}
    onEnergyMode={overview && phase !== 'done' ? changeEnergyMode : null}
  />
  const activeNav = view==='build' || ['timer','mehr'].includes(tab) ? 'mehr' : tab
  return (
    <main ref={appRef} data-update-tab={mayUpdate ? tab : undefined} className={`app ${plan.accent} withTabbar ff3App ${maintenance?'ff3Balance':'ff3Strength'}${activeWorkout && tab==='training' && view==='train'?' ff3Focus':''}`}>
      <nav className="topnav" aria-label="Hauptnavigation">
        <span className="brand"><BrandMark /> <span>Fit<span className="ffBrandEmphasis">Flow</span></span></span>
        <div className="topActions">
          <ProfileSwitcher owner={currentOwner} entries={builtinEntries} disabled={activeWorkout||view==='build'} onChange={switchProfile}/>
          <CloudSyncIndicator onOpen={() => setSettingsOpen(true)} />
          <button className="themeToggle" onClick={() => setSettingsOpen(true)} aria-label="Einstellungen" title="Einstellungen">
            <Settings size={19} />
          </button>
        </div>
      </nav>

      <nav className="bottomnav ff3Nav" aria-label="Bereiche">
        {[
          ['heute', House, 'Heute'],
          ['training', Dumbbell, 'Training'],
          ['uebungen', ListChecks, 'Übungen'],
          ['ernaehrung', Utensils, 'Ernährung'],
          ['fortschritt', ChartColumn, 'Statistik'],
          ['mehr', Ellipsis, 'Mehr'],
        ].map(([key, Icon, label]) => (
          <button key={key} className={activeNav === key ? 'active' : ''} aria-current={activeNav===key?'page':undefined} onClick={() => openTab(key)}>
            <Icon size={22} strokeWidth={activeNav === key ? 2.3 : 1.8} /> <span>{label}</span>
          </button>
        ))}
      </nav>

      {view === 'train' ? (
        <>
          {tab === 'heute' && currentOwner === 'rene' && <Creatine/>}
          {tab === 'heute' && cardioPanel}
          {tab === 'heute' && <HomeStudio
            key={currentOwner+today} owner={currentOwner} ownerName={ownerName} ownerOf={ownerOf}
            dumbbells={gear.dumbbells} programId={person} plan={plan} day={activeWorkout?day:plan.days[dueDay]||day}
            history={personalHistory} log={log} weekCount={weekCount} goal={goal} pauseSeconds={pauseSeconds}
            foodDay={journal[currentOwner+':'+today]} meals={todaysMeals}
            nutrition={totals(todaysMeals)} goals={nutritionGoals[currentOwner]}
            active={activeWorkout} onTraining={()=>{
              if(!activeWorkout && (dueDay!==dayIndex || phase==='done'))selectDay(dueDay)
              showSession()
            }}
            onNutrition={()=>openTab('ernaehrung')} onProgress={()=>openTab('fortschritt')} onPrograms={openPrograms}
            smart={smart} onSmart={openSmart} onRegular={()=>{setPerson(currentOwner);openTab('training')}}
            weekly={weekly} nextSessions={nextSessions} onTarget={changeWeekTarget} onCardio={changeCardio} onProgression={changeProgression} onPrepare={openWeekly}
          />}
          {tab === 'ernaehrung' && <Nutrition journal={journal} record={recordFood} history={personalHistory} weights={body[currentOwner]||[]} key={currentOwner} owner={currentOwner} ownerName={ownerName} data={nutrition} goals={nutritionGoals[currentOwner]} onSave={(date,raw,id)=>{const key=id||makeId();recordFood({id:currentOwner+":"+date,date,closed:false});setNutrition(old=>saveMeal(old,currentOwner,date,raw,key))}} onDelete={id=>{const date=nutrition[id].date;recordFood({id:currentOwner+":"+date,date,closed:false});setNutrition(old=>removeMeal(old,currentOwner,id))}} onGoals={values=>setNutritionGoals(old=>({...old,[currentOwner]:{...(old[currentOwner]?.bodyGoal ? {bodyGoal:old[currentOwner].bodyGoal}:{}),...values,updatedAt:new Date().toISOString()}}))}/>}
          {tab === 'mehr' && <MoreStudio active={activeWorkout} onTimer={()=>openTab('timer')} onPrograms={openPrograms} onSettings={()=>setSettingsOpen(true)}/>}

          {maintenance && personalPlan && overview && phase!=='done' && !focusedTraining && ['training','uebungen'].includes(tab) &&
            <button type="button" className="ff3HeroButton" onClick={()=>setPerson(currentOwner)}>Zum persönlichen Wochenplan</button>}
          {focusedTraining ? <WeeklyPlanner key={currentOwner+weekly.monday} prepared={plan} context={weekly}
            onTarget={changeWeekTarget} onCardio={changeCardio} onProgression={changeProgression} onPrepare={openWeekly} history={personalHistory} pauseSeconds={pauseSeconds}
            renderFocus={props=><TrainingFocus {...props} listOnly={tab==='uebungen'} context={weekly} log={log} history={personalHistory}
              pauseSeconds={pauseSeconds} dumbbells={gear.dumbbells}/>}>
            <details className="morePlans"><summary>Andere Programme</summary>{picker}</details>
          </WeeklyPlanner> : picker}
          {!focusedTraining && ['uebungen','timer'].includes(tab) && <header className="ffSubPageHead">

            <h1>{tab === 'fortschritt' ? 'Dein Fortschritt.' : tab === 'uebungen' ? 'Übungen' : 'Timer'}</h1>
            <p>{tab === 'fortschritt' ? 'Jede Wiederholung zählt. Hier siehst du deine Entwicklung.' : tab === 'uebungen' ? 'Wähle eine Übung für die Anleitung.' : 'Konzentrier dich auf deinen Rhythmus.'}</p>
          </header>}

          {tab === 'uebungen' && activeWorkout && nextSessions}
          {tab === 'training' && activeWorkout && <div className="ff3ActiveHeader"><span>{plan.builtin?'Grundtraining':plan.name} · {day.title}</span><button onClick={()=>openTab('uebungen')}><ListChecks size={17}/> Übungen</button></div>}
          {tab === 'training' && !focusedTraining && (
          <section className="dashboard singleCol">
            {overview && phase !== 'done' ? (
              <article className="sessionCard overviewCard" ref={sessionRef} tabIndex={-1} aria-label="Training starten und Übungen ansehen">
                <WorkoutOverview
                  programKey={person}
                  plan={plan}
                  day={day}
                  dayIndex={dayIndex}
                  steps={steps}
                  imagePerson={imagePerson}
                  owner={currentOwner}
                  log={log}
                  history={personalHistory}
                  pauseSeconds={pauseSeconds}
                  goal={weekly?.enabled ? weekly.goal : goal}
                  weekCount={weekly?.enabled ? weekly.completed.length : weekCount}
                  startBlocked={weeklyStartBlocked ? (plan.weeklyFor.date>today ? 'Geplant für '+plan.weeklyFor.date.split('-').reverse().join('.')+'. Du kannst die Einheit an diesem Tag starten.' : 'Bitte erstelle über die Wochenplanung eine aktuelle Einheit.') : ''}
                  onStart={startWorkout}
                  onOpenExercise={(i) => setSheetStep(i)}
                >{nextSessions}</WorkoutOverview>
              </article>
            ) : (
            <article className={`sessionCard${phase!=='done'?' ffLiveSession':''}${phase==='rest'?' ffLiveRest':''}`}>
              {phase === 'done' ? (
                <FinishSummary cardioPanel={cardioPanel}
                  day={day}
                  durationMs={lastWorkout?.durationSec ? lastWorkout.durationSec * 1000 : currentSession ? sessionElapsed(currentSession) : 0}
                  volume={sessionVolume}
                  maintenance={maintenance}
                  completed={completedExercises}
                  total={steps.length}
                  sets={lastWorkout?.sets ?? setsDone}
                  weekCount={weekly?.enabled ? weekly.completed.length : weekCount}
                  goal={weekly?.enabled ? weekly.goal : goal}
                  prs={maintenance ? [] : prs}
                  badges={maintenance ? newBadges.filter(fitnessBadge) : newBadges}
                  name={ownerName}
                  muscles={lastWorkout?.muscles}
                  onStats={() => setTab('fortschritt')}
                  onRestart={plan.smartFor || plan.weeklyFor ? ()=>{setPerson(currentOwner);openTab('heute')} : resetWorkout}
                />
              ) : (
                <>
                  <div className="sessionTop" ref={liveRef}>
                    <SessionClock session={currentSession} />
                    <span className="sessionCount">
                      {stepIndex + 1} von {steps.length}
                      <button className="voiceBtn" onClick={() => toggleVoice()} aria-pressed={voiceOn} aria-label={voiceOn ? 'Countdown-Ansage ausschalten' : 'Countdown-Ansage einschalten'}>
                        {voiceOn ? <Volume2 size={17} /> : <VolumeX size={17} />}
                      </button>
                    </span>
                  </div>
                  <div className="progressLine" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>

                  <header className="ffLiveTitle">
                    <div className="ffLiveEyebrow"><span><TypeIcon size={15}/> {phaseLabel}</span><small>{phase==='rest'?'ERHOLUNG':'ÜBUNG '+String(stepIndex+1).padStart(2,'0')}</small></div>
                    <h2>{phase==='rest'?(isSetRest?'Satzpause':'Pause'):currentStep.name}</h2>
                    <p>{phase==='rest'?currentStep.name:displayReps && loggable && sug?.w ? fmtSet(currentDraft)+' Wdh.' : currentStep.reps.replace(/(\d)\s*[x×]\s*(\d)/i,'$1 × $2')}{phase==='work'&&effectiveSets>1?' · Satz '+(setIndex+1)+' von '+effectiveSets:''}</p>
                    {phase==='work' && showTimer && <TimerRing seconds={seconds} total={workSeconds} label="Restzeit" running={running}/>}
                  </header>
                  {phase==='work' && <SessionMedia
                    phase={phase}
                    step={currentStep}
                    stepKey={`${programId}-${dayIndex}-${stepIndex}`}
                    imageMode={imageMode}
                    onImageMode={setImageMode}
                    person={imagePerson}
                    image={currentImage}
                    imageFocus={currentImageFocus}
                    guide={currentGuide}
                    hasAnim={hasAnim}
                    badge={null}
                  /> }
                  <div className="sessionBody">
                  {phase === 'work' && superset && (
                    <p className="supersetTag"><Link2 size={14} /> Supersatz {superset.letter}{superset.pos} <span>· {superset.pos < superset.size ? `danach direkt ${steps[stepIndex + 1].name}` : 'danach Pause'}</span></p>
                  )}

                  {phase === 'work' && effectiveSets > 1 && (
                    <div className="setBar">
                      <div className="setDots" aria-label={`Satz ${setIndex + 1} von ${effectiveSets}`}>
                        {Array.from({ length: effectiveSets }, (_, i) => (
                          <span key={i} className={i < setIndex ? 'done' : i === setIndex ? 'current' : ''} />
                        ))}
                      </div>
                      <span className="setIndicator">Satz {setIndex + 1}/{effectiveSets}</span>
                      <div className="setStepper">
                        <button onClick={() => adjustSets(-1)} disabled={effectiveSets <= 1} aria-label="Satz entfernen">−</button>
                        <button onClick={() => adjustSets(1)} disabled={effectiveSets >= (person === ENERGY_ID ? defaultSets : 10)} aria-label="Satz hinzufügen">+</button>
                      </div>
                    </div>
                  )}

                  {loggable && (
                    <SetLogger
                      key={draftKey}
                      draft={currentDraft}
                      onDraft={(d) => setDraft({ ...d, key: draftKey })}
                      dumbbells={currentOwner==='rene'?gear.dumbbells:null}
                      weighted={weighted}
                      last={lastLog}
                      sug={setIndex === 0 && !(sessionLog[stepIndex] || []).some(Boolean) ? sug : null}
                      doneSets={sessionLog[stepIndex] || []}
                      setIndex={setIndex}
                      gear={gear}
                    />
                  )}

                  {phase === 'rest' && prs.some((p) => p.name === currentStep.name) && (sessionLog[stepIndex] || []).length > 0 && (
                    <p className="recordToast"><Medal size={18} /> Neuer Rekord: {prs.find((p) => p.name === currentStep.name).text}</p>
                  )}

                  {showTimer && phase === 'rest' && (
                    <TimerRing
                      seconds={seconds}
                      total={restDuration}
                      label={isSetRest ? 'Satzpause' : 'Pause'}
                      running={running}
                    />
                  )}

                  {phase === 'rest' ? (
                    <>
                      <div className={`controls mainControls${restEnded ? ' single' : ''}`}>
                        {restEnded ? (
                          <button className="primaryAction big" onClick={advanceAfterRest}>
                            <SkipForward size={22} /> Weiter
                          </button>
                        ) : (
                          <>
                            <button className="primaryAction big" onClick={advanceAfterRest}>
                              <SkipForward size={22} /> Pause beenden
                            </button>
                            <button className="secondaryAction" onClick={togglePlay} aria-label={running ? 'Pause anhalten' : 'Pause fortsetzen'}>
                              {running ? <Pause size={20} /> : <Play size={20} />}
                            </button>
                            <button className="secondaryAction" onClick={resetPause} aria-label="Pause zurücksetzen"><RotateCcw size={20} /></button>
                          </>
                        )}
                      </div>
                      <div className="restPresets" aria-label="Pausenlänge">
                        <span>Pause</span>
                        {(currentStep.restSec ? [60,75,90,120,180] : PAUSE_PRESETS).map((preset) => (
                          <button key={preset} className={restDuration === preset ? 'active' : ''} onClick={() => changePause(preset)}>
                            {preset}s
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className={`controls mainControls${isTimed ? ' timed' : ' single'}`}>
                        {isTimed && (
                          <button className="primaryAction big" onClick={togglePlay}>
                            {running ? <Pause size={22} /> : <Play size={22} />}
                            {running ? 'Pause' : seconds < workSeconds && seconds > 0 ? 'Weiter' : 'Start'}
                          </button>
                        )}
                        <button className="doneAction big" onClick={completeExercise}>
                          <CheckCircle2 size={22} />
                          {currentStep.type === 'warmup' ? 'Weiter' : effectiveSets > 1 ? `Satz ${setIndex + 1} erledigt` : 'Erledigt'}
                        </button>
                      </div>
                      {isTimed && (
                        <div className="restPresets" style={maintenance && currentStep.type==='cardio'?{display:'flex',flexWrap:'wrap'}:undefined} aria-label="Übungs-Dauer">
                          <span>Dauer</span>
                          {((person === ENERGY_ID || (maintenance && plan.weeklyFor)) && currentStep.type === 'cardio' ? [300,600,900,1200,1500,1800] : WORK_PRESETS).map((preset) => (
                            <button key={preset} className={workSeconds === preset ? 'active' : ''} onClick={() => changeWork(preset)}>
                              {preset >= 60 && (person === ENERGY_ID || (maintenance && plan.weeklyFor)) && currentStep.type === 'cardio' ? preset / 60 + ' Min' : preset + 's'}
                            </button>
                          ))}
                        </div>
                      )}
                      <div className="subActions">
                        <button onClick={previousExercise} disabled={stepIndex === 0}><SkipBack size={17} /> Zurück</button>
                        <button onClick={skipExercise}><SkipForward size={17} /> Überspringen</button>
                        <button onClick={() => setConfirmRestart(true)}><RotateCcw size={17} /> Neustart</button>
                      </div>
                    </>
                  )}

                  {phase==='work'?<details className="ffLiveDetails"><summary>Technik &amp; Verlauf <span>+</span></summary><div>                  <p className="exerciseText">
                    {phase === 'rest'
                      ? restEnded
                        ? 'Pause vorbei – tippe auf Weiter, wenn du startklar bist.'
                        : isSetRest
                          ? 'Kurz erholen, dann kommt der nächste Satz.'
                          : 'Atmen, kurz trinken und bereit machen.'
                      : currentStep.detail}
                  </p>
                  {phase === 'work' && <ExerciseTechnique step={currentStep} compact />}

                  {phase === 'work' && (stepVideo || plan.builtin || loggable) && (
                    <div className="videoActions">
                      {loggable && (
                        <button className="ghostBtn" onClick={() => setSheetStep(stepIndex)}>
                          <History size={16} /> Verlauf
                        </button>
                      )}
                      {stepVideo && (
                        <button className="ghostBtn" onClick={() => setShowVideo((v) => !v)}>
                          <Video size={16} /> {showVideo ? 'Video ausblenden' : 'Video anzeigen'}
                        </button>
                      )}
                      {plan.builtin && (
                        <button className="ghostBtn subtle" onClick={() => setLinkTarget({ key: videoKey(programId, dayIndex, currentStep), value: videos[videoKey(programId, dayIndex, currentStep)] || '', name: currentStep.name })}>
                          {stepVideo ? 'Video ändern' : <><Video size={16} /> Eigenes Video verknüpfen</>}
                        </button>
                      )}
                    </div>
                  )}
                  {showVideo && stepVideo && phase === 'work' && (
                    <VideoPlayer url={stepVideo} onClose={() => setShowVideo(false)} />
                  )}

</div></details>:<p className="ffLiveRestHint">{restEnded?'Bereit? Weiter zum nächsten Satz.':'Atmen, trinken und kurz erholen.'}</p>}

                  </div>

                  {nextUp && (
                    <div className="upNext">
                      {nextUp.step ? (
                        <ExercisePreview step={nextUp.step} image={imageFor(nextUp.step, imagePerson)} person={imagePerson}/>
                      ) : (
                        <span className="upNextIcon"><Trophy size={20} /></span>
                      )}
                      <div>
                        <span>Als Nächstes</span>
                        <strong>{nextUp.label}</strong>
                        {nextUp.sub ? <small>{nextUp.sub}</small> : nextUp.kind === 'step' && <small>{nextUp.step.reps}</small>}
                      </div>
                    </div>
                  )}
                </>
              )}
            </article>
            )}
          </section>
          )}

          {tab === 'uebungen' && !focusedTraining && (
          <section className="dashboard singleCol">
            <ExerciseList
              displayReps={displayReps}
              plan={plan}
              day={day}
              steps={steps}
              progress={progress}
              stepIndex={stepIndex}
              phase={phase}
              doneSteps={doneSteps}
              hasVideo={hasVideo}
              onPick={pickStep}
              onInfo={setSheetStep}
              activeWorkout={activeWorkout}
              sessionLog={sessionLog}
              onMove={reorderExercise}
              onResume={()=>openTab('training')}
            />
          </section>
          )}

          {tab === 'timer' && (
          <section className="dashboard singleCol">
            <CustomTimer />
          </section>
          )}

          {tab === 'fortschritt' && (
            <ProgressCalendar key={currentOwner} history={history} goal={planGoal} log={log} owner={currentOwner} ownerName={ownerName} ownerOf={ownerOf}>
              <BodyCard
                bodyGoal={nutritionGoals[currentOwner]?.bodyGoal}
                onBodyGoal={bodyGoal=>setNutritionGoals(old=>({...old,[currentOwner]:{...old[currentOwner],bodyGoal,updatedAt:new Date().toISOString()}}))}
                entries={body[currentOwner] || []}
                ownerName={ownerName}
                maintenance={maintenance}
                onSave={(date, values) => setBody((b) => upsertBody(b, currentOwner, date, values))}
                onRemove={(date) => setBody((b) => removeBody(b, currentOwner, date))}
              />
              {maintenance && <details className="ff3Panel">
                <summary>Weitere Aktivitäten</summary>
                <ConnieMovement today={today} monday={weekly.monday} entries={movement} onMove={row=>setMovement(prev=>({...prev,[row.id]:row}))}/>
              </details>}
            </ProgressCalendar>
          )}

        </>
      ) : (
        <section className="dashboard editorMode">
          <Builder
            customPlans={customPlans}
            builtinPlans={builtinPlans}
            owner={builderOwner}
            onOwner={setBuilderOwner}
            selected={customPlans[person] ? person : null}
            templates={PROGRAM_TEMPLATES}
            onChange={updateCurrentPlan}
            onNew={createProgram}
            onGenerate={openGenerator}
            onAddTemplate={addTemplate}
            onDuplicateBuiltin={duplicateBuiltin}
            onDelete={deleteProgram}
            onBack={() => setView('train')}
            onRun={runProgram}
          />
        </section>
      )}

      {linkTarget && (
        <div className="modalOverlay" onClick={() => setLinkTarget(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Video verknüpfen">
            <h3>Video verknüpfen</h3>
            <p className="muted">YouTube-Link oder direkte Video-URL (z. B. .mp4).</p>
            <input
              className="modalInput"
              type="url"
              value={linkTarget.value}
              onChange={(e) => setLinkTarget((t) => ({ ...t, value: e.target.value }))}
              placeholder="https://youtu.be/…"
              autoFocus
            />
            <a className="searchLink" href={youtubeSearchUrl(linkTarget.name || '')} target="_blank" rel="noreferrer">
              → Passendes Video auf YouTube suchen
            </a>
            <div className="modalActions">
              <button className="ghostBtn" onClick={() => setLinkTarget(null)}>Abbrechen</button>
              {videos[linkTarget.key] && (
                <button className="ghostBtn danger" onClick={() => saveVideoLink(linkTarget.key, '')}>Entfernen</button>
              )}
              <button className="primaryAction" onClick={() => saveVideoLink(linkTarget.key, linkTarget.value)}>Speichern</button>
            </div>
          </div>
        </div>
      )}

      {sheetStep != null && steps[sheetStep] && (
        <ExerciseSheet
          step={steps[sheetStep]}
          prescription={displayReps?.(steps[sheetStep])}
          owner={currentOwner}
          log={log}
          onClose={() => setSheetStep(null)}
          onStart={!activeWorkout && !weeklyStartBlocked && (sheetStep !== stepIndex || overview) ? () => pickStep(sheetStep) : null}
        />
      )}

      {settingsOpen && (
        <SettingsSheet
          theme={theme}
          onTheme={setTheme}
          goal={planGoal}
          planActive={personalPlan}
          onGoal={setGoal}
          version={APP_VERSION}
          voiceOn={voiceOn}
          onVoice={toggleVoice}
          gear={gear}
          home={currentOwner==='rene'}
          onGear={setGear}
          ownerName={ownerName}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {confirmRestart && (
        <div className="modalOverlay" onClick={() => setConfirmRestart(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Training neu starten">
            <h3>Training neu starten?</h3>
            <p className="muted">Dein Fortschritt und die Zeit für dieses Training werden zurückgesetzt.</p>
            <div className="modalActions">
              <button className="ghostBtn" onClick={() => setConfirmRestart(false)}>Abbrechen</button>
              <button className="primaryAction" onClick={resetWorkout}><RotateCcw size={16} /> Neu starten</button>
            </div>
          </div>
        </div>
      )}

      {confirmKey && (
        <div className="modalOverlay" onClick={() => setConfirmKey(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Programm löschen">
            <h3>Programm löschen?</h3>
            <p className="muted">„{customPlans[confirmKey]?.name}" wird endgültig gelöscht.</p>
            <div className="modalActions">
              <button className="ghostBtn" onClick={() => setConfirmKey(null)}>Abbrechen</button>
              <button className="ghostBtn danger" onClick={confirmDelete}><Trash2 size={16} /> Löschen</button>
            </div>
          </div>
        </div>
      )}

      <Generator
        open={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
        onGenerate={generateProgram}
      />

    </main>
  )
}
