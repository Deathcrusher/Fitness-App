import { describe, expect, it } from 'vitest'
import { moveFor, MOVES } from './figure/moves'
import { builtinPlans, warmupSteps } from './plans'
import { balanceCardio, cardioForSlot, showWeeklyScreen, refreshFlexPreview, weeklyContext, buildWeeklyPlan, mondayOf, previewWeek } from './weeklyTraining'
import { musclesOf, addMuscles, plannedSets } from './muscles'
const basePlan=builtinPlans.rene
const monday='2026-12-07'
const entry=(i,date)=>({owner:'rene',programId:'rene',date,dayIndex:i,muscles:basePlan.days[i].steps.reduce((a,s)=>addMuscles(a,musclesOf(s),plannedSets(s)),{})})
const ctx=(history=[],today='2026-12-09',target=2)=>weeklyContext({owner:'rene',today,history,basePlan,ownerOf:e=>e.owner,preference:{week:monday,target}})
describe('adaptive weekly training',()=>{
 it('starts on Monday and expires next Monday',()=>{
  expect(mondayOf('2026-12-13')).toBe(monday)
  expect(ctx([],'2026-12-14').enabled).toBe(false)
 })
 it('repeats only the chosen profile frequency and starts a fresh week after Sunday',()=>{
  const context=(owner,repeat)=>weeklyContext({owner,today:'2026-12-14',history:[entry(2,'2026-12-13')],
    basePlan:builtinPlans[owner],ownerOf:e=>e.owner,preference:{week:monday,target:2,repeat}})
  const c=context('rene',true)
  expect(c).toMatchObject({enabled:true,repeat:true,goal:2,remaining:2,completed:[],suggested:'2026-12-15'})
  expect(buildWeeklyPlan({context:c,basePlan,date:c.today})).toBeNull()
  expect(previewWeek(c,basePlan).map(p=>p.weeklyFor.slot)).toEqual([1,2])
  expect(context('rene',false).enabled).toBe(false)
  expect(context('connie',true)).toMatchObject({enabled:true,goal:2,repeat:true})
  expect(context('connie',false).enabled).toBe(false)
 })
 it('counts completed Monday then fills the missing posterior chain',()=>{
  const c=ctx([entry(0,monday)])
  expect(c.remaining).toBe(1)
  const p=buildWeeklyPlan({context:c,basePlan,date:'2026-12-11'})
  expect(p.days[0].steps.some(s=>/Rumänisches/.test(s.name))).toBe(true)
  expect(p.days[0].steps.filter(s=>s.type==='warmup')).toHaveLength(warmupSteps().length)
  expect(p.days[0].steps.filter(s=>['upper','lower','core'].includes(s.type)).every(s=>s.reps.startsWith('3 x '))).toBe(true)
 })
 it('does not count specials as a full session but credits their muscles',()=>{
  const c=ctx([{owner:'rene',date:monday,programId:'arms',muscles:{biceps:6}}])
  expect(c.completed).toEqual([])
  expect(c.actual.biceps).toBe(6)
 })
 it('does not repeat same day or next day and respects completed target',()=>{
  const c=ctx([entry(0,monday),entry(1,'2026-12-09')])
  expect(c.remaining).toBe(0)
  expect(buildWeeklyPlan({context:c,basePlan,date:'2026-12-11'})).toBeNull()
  const one=ctx([entry(1,'2026-12-09')])
  expect(buildWeeklyPlan({context:one,basePlan,date:'2026-12-10'})).toBeNull()
  expect(buildWeeklyPlan({context:one,basePlan,date:'2026-12-11'})).not.toBeNull()
 })
 it('does not count partial or foreign sessions',()=>{
  const c=ctx([{...entry(0,monday),strengthExercises:1},{...entry(1,'2026-12-09'),owner:'connie'}])
  expect(c.completed).toEqual([])
 })
 it('preserves recovery across a week boundary and resets the base plan',()=>{
  const c=ctx([entry(2,'2026-12-13')],'2026-12-14')
  expect(c.resetRegular).toBe(true)
  expect(c.suggested).toBe('2026-12-15')
 })
 it('resets the rotation only once when an adaptive plan expires',()=>{
  const pastWeek=[entry(0,'2026-12-15'),entry(1,'2026-12-17')]
  expect(ctx(pastWeek,'2026-12-21').resetRegular).toBe(false)
  expect(ctx([],'2026-12-21',null).resetRegular).toBe(false)
  expect(ctx([{...pastWeek[0],owner:'connie'}],'2026-12-21').resetRegular).toBe(true)
 })
 it('can raise the target again without losing history',()=>{
  expect(ctx([entry(0,monday)],'2026-12-09',3).remaining).toBe(2)
 })
})

describe('Wochenvorschau', () => {
  it('projects the same second session as a full first workout without writing history', () => {
    const c=ctx([],monday)
    const before=JSON.stringify(c)
    const plans=previewWeek(c,basePlan)
    expect(plans.map(p=>p.weeklyFor.slot)).toEqual([1,2])
    expect(plans[1].weeklyFor.date).toBe('2026-12-09')
    const muscles=plans[0].days[0].steps.reduce((a,s)=>addMuscles(a,musclesOf(s),plannedSets(s)),{})
    const actual=ctx([{owner:'rene',date:monday,weeklyFor:plans[0].weeklyFor,muscles}])
    expect(plans[1]).toEqual(buildWeeklyPlan({context:actual,basePlan}))
    expect(JSON.stringify(c)).toBe(before)
    expect(previewWeek(actual,basePlan)).toEqual([plans[1]])
  })
  it('respects Sunday, recovery time and week boundaries',()=>{
    expect(previewWeek(ctx([],monday,3),basePlan).map(p=>p.weeklyFor.slot)).toEqual([1,2,3])
    expect(previewWeek(ctx([],monday),basePlan,'2026-12-12')).toHaveLength(1)
    expect(previewWeek(ctx([entry(0,'2026-12-12')],'2026-12-13'),basePlan)).toHaveLength(0)
    expect(previewWeek(ctx([],'2026-12-14'),basePlan)).toEqual([])
  })
})

describe('flexible week',()=>{
  const flex=(history=[],today='2026-12-11',log={})=>weeklyContext({owner:'rene',today,history,log,basePlan,ownerOf:e=>e.owner,preference:{week:monday,target:2,flex:true}})
  const work=p=>p.days[0].steps.filter(s=>s.type!=='warmup')
  it('secures a full Friday and offers Sunday only when possible',()=>{
    const c=flex()
    expect(c.goal).toBe(1)
    const plans=previewWeek(c,basePlan)
    expect(plans.map(p=>p.weeklyFor.date)).toEqual(['2026-12-11','2026-12-13'])
    expect(work(plans[0])).toHaveLength(10)
    const names=work(plans[0]).map(s=>s.name)
    expect(names.slice(names.indexOf('Wrist Curls')-1,names.indexOf('Wrist Curls')+1)).toEqual(['Reverse Curls','Wrist Curls'])
    const plan=plans[0],day=plan.days[0]
    const old={p:{...plan,days:[{...day,steps:day.steps.filter(s=>s.name!=='Reverse Curls')}]}}
    const saved={person:'p',overview:true,phase:'work'}
    const updated=refreshFlexPreview(old,saved,c.today,basePlan)
    expect(updated.p.days[0].steps.length).toBe(day.steps.length)
    expect(refreshFlexPreview(updated,saved,c.today,basePlan)).toBe(updated)
    expect(refreshFlexPreview(old,{...saved,overview:false},c.today,basePlan)).toBe(old)
    expect(refreshFlexPreview(old,{...saved,setsDone:1},c.today,basePlan)).toBe(old)
    expect(work(plans[0]).every(s=>plannedSets(s)===3)).toBe(true)
    const extras=['Reverse Flys','Reverse Crunches']
    expect(work(previewWeek({...c,extras},basePlan)[0]).filter(s=>extras.includes(s.name)).map(s=>s.name)).toEqual(extras)
    expect(previewWeek(flex([],'2026-12-12'),basePlan)).toHaveLength(1)
    expect(flex([],'2026-12-14').flex).toBe(false)
  })
  it('uses recent work, ignores foreign and stale entries and recalculates the bonus',()=>{
    const recent={owner:'rene',date:'2026-12-05',muscles:{quads:6}}
    const c=flex([recent,{...recent,date:'2026-11-20'},{...recent,owner:'connie'}],undefined,{'rene::Kniebeugen':[{date:recent.date,sets:[{w:12,r:10}]}]})
    expect(c.prior.quads).toBe(6)
    expect(work(previewWeek(c,basePlan)[0]).find(s=>s.name==='Kniebeugen').lastPerformance).toBe('12 kg × 10')
    const done={owner:'rene',date:'2026-12-11',weeklyFor:{owner:'rene'},strengthExercises:3,muscles:{chest:6,back:3,biceps:3}}
    const next=flex([done],'2026-12-13')
    expect(next.remaining).toBe(1)
    expect(next.actual.chest).toBe(6)
    expect(previewWeek(next,basePlan)[0].weeklyFor.slot).toBe(2)
    expect(previewWeek(flex([done],'2026-12-12'),basePlan)[0].weeklyFor.date).toBe('2026-12-13')
  })
})

describe('Connie weekly training',()=>{
  const base=builtinPlans.connie
  const context=(target=2,history=[])=>weeklyContext({owner:'connie',today:monday,history,basePlan:base,ownerOf:e=>e.owner,preference:{week:monday,target,flex:target===2}})
  it('keeps both cardio blocks inside two full-body sessions on a midweek start and rollover',()=>{
    const preference={week:'2026-12-28',repeat:true,target:2,flex:false,cardioBySlot:{1:{mode:'bike',minutes:30},2:{mode:'hoop',minutes:20}}}
    const sessions=(today,history=[])=>previewWeek(weeklyContext({owner:'connie',today,history,basePlan:base,ownerOf:e=>e.owner,preference}),base)
    const plans=sessions('2026-12-30')
    expect(plans.map(p=>p.weeklyFor.date)).toEqual(['2026-12-30','2027-01-01'])
    const steps=plans.map(p=>p.days[0].steps)
    const strength=steps.map(day=>day.filter(s=>['lower','upper','core'].includes(s.type)))
    expect(strength.map(day=>day.length)).toEqual([5,6])
    expect(strength.flat().every(s=>plannedSets(s)===2)).toBe(true)
    expect(steps.map(day=>day.filter(s=>s.type==='cardio').map(s=>[s.move,s.durationSec]))).toEqual([[['bike',1800]],[['hulaHoop',1200]]])
    const completed=plans.map(p=>({owner:'connie',date:p.weeklyFor.date,programId:'connie',strengthExercises:5}))
    expect(sessions('2026-12-31',completed.slice(0,1)).map(p=>p.weeklyFor.slot)).toEqual([2])
    expect(sessions('2027-01-02',completed)).toHaveLength(0)
    expect(sessions('2027-01-04',completed).map(p=>p.days[0].steps.at(-1).move)).toEqual(['bike','hulaHoop'])
  })
  it('lets Connie progress strength and endurance independently without changing the weekly goal',()=>{
    for(const extraSets of [false,true])for(const extraRide of [false,true]){
      const preference={target:2,week:monday,repeat:true,extraSets,extraRide,cardioBySlot:{1:{mode:'bike',minutes:30},2:{mode:'hoop',minutes:20}}}
      const make=(today,history=[])=>weeklyContext({owner:'connie',today,history,basePlan:base,ownerOf:e=>e.owner,preference})
      const [a,b]=previewWeek(make(monday),base)
      const work=p=>p.days[0].steps.filter(s=>['lower','upper','core'].includes(s.type))
      const cardio=p=>p.days[0].steps.filter(s=>s.type==='cardio').map(s=>[s.move,s.durationSec])
      expect(work(a).map(moveFor)).toEqual(['gobletSquat','row','floorPress','bridge','deadBug'])
      expect(work(b).map(moveFor)).toEqual(['reverseLunge','romanianDeadlift','row','press','floorPress','plank'])
      for(const s of [...work(a),...work(b)]){
        expect(!!MOVES[moveFor(s)]?.keys.length).toBe(true)
        expect(Object.keys(musclesOf(s)).length>0).toBe(true)
      }
      expect(work(a).map(s=>plannedSets(s))).toEqual(extraSets?[3,3,3,2,2]:[2,2,2,2,2])
      expect(work(b).map(s=>plannedSets(s))).toEqual(extraSets?[3,2,3,2,2,2]:[2,2,2,2,2,2])
      expect(cardio(a)).toEqual([['bike',1800]])
      expect(cardio(b)).toEqual(extraRide?[['hulaHoop',1200],['bike',600]]:[['hulaHoop',1200]])
      const second=make('2026-12-09',[{owner:'connie',date:monday,programId:a.id,weeklyFor:a.weeklyFor,strengthExercises:5}])
      expect(buildWeeklyPlan({context:second,basePlan:base}).days).toEqual(b.days)
      const easy=buildWeeklyPlan({context:{...second,easy:true},basePlan:base})
      expect(cardio(easy)).toEqual([['hulaHoop',300]])
      expect(work(easy).every(s=>plannedSets(s)===1)).toBe(true)
      expect(cardio(buildWeeklyPlan({context:{...second,cardioBySlot:{2:{mode:'bike',minutes:25}}},basePlan:base}))).toEqual([['bike',1500]])
      expect(make('2026-12-14')).toMatchObject({extraSets,extraRide,goal:2})
    }
  })
  it('keeps strength presets separate and includes timed cardio',()=>{
    const c=context()
    const plans=previewWeek(c,base)
    expect(plans).toHaveLength(2)
    expect(c.goal).toBe(1)
    const work=plans[0].days[0].steps.filter(s=>s.type!=='warmup')
    expect(work).toHaveLength(6)
    expect(work.slice(0,5).every(s=>s.type && plannedSets(s)===2)).toBe(true)
    expect(work.at(-1).durationSec).toBe(1200)
    expect(plans[1].days[0].steps.some(s=>s.name==='Ausfallschritte')).toBe(true)
    expect(previewWeek({...c,cardio:'bike'},base).every(p=>p.days[0].steps.at(-1).durationSec===1200)).toBe(true)
  })
  it('defaults to two distinct endurance blocks and no extra base-plan days on a new device',()=>{
    const c=weeklyContext({owner:'connie',today:monday,history:[],basePlan:base,ownerOf:e=>e.owner})
    expect(c).toMatchObject({enabled:true,repeat:true,target:2,flex:false})
    expect(previewWeek(c,base).map(p=>p.days[0].steps.at(-1).name)).toEqual(['Hometrainer','Hula Hoop'])
    const view={owner:'connie',enabled:true,builtin:false,weeklyFor:null}
    expect(showWeeklyScreen(view)).toBe(true)
    expect(showWeeklyScreen({...view,alternate:true})).toBe(false)
    expect(showWeeklyScreen({...view,owner:'rene'})).toBe(false)
    expect(showWeeklyScreen({...view,enabled:false})).toBe(false)
  })
  it('retains individual cardio choices across the preview, actual start and next week',()=>{
    const preference={target:2,week:monday,repeat:true,cardioBySlot:{1:{mode:'bike',minutes:25},2:{mode:'walk',minutes:30}}}
    const make=(today,history=[])=>weeklyContext({owner:'connie',today,history,basePlan:base,ownerOf:e=>e.owner,preference})
    const c=make(monday)
    const preview=previewWeek(c,base)
    expect(preview.map(p=>p.days[0].steps.at(-1).durationSec)).toEqual([1500,1800])
    expect(previewWeek({...c,easy:true},base).map(p=>p.days[0].steps.at(-1).durationSec)).toEqual([300,1800])
    const next=make('2026-12-09',[{owner:'connie',date:monday,programId:'connie',strengthExercises:4}])
    expect(buildWeeklyPlan({context:next,basePlan:base}).days[0].steps.at(-1)).toMatchObject({move:'walk',durationSec:1800})
    expect(cardioForSlot(make('2026-12-14'),1)).toMatchObject({key:'bike',minutes:25})
    expect(cardioForSlot({...c,cardioBySlot:{1:{mode:'gone',minutes:300}}},1)).toMatchObject({key:'bike',minutes:20})
  })
  it('respects completed strength work even when muscle detail is missing',()=>{
    const c=context(2,[{owner:'connie',date:monday,programId:'connie',strengthExercises:5}])
    expect(c.suggested).toBe('2026-12-09')
  })
  it('shortens only the selected balance session and leaves the next one intact',()=>{
    const [light,next]=previewWeek({...context(2),easy:true,flex:false,cardio:'ride'},base)
    const work=light.days[0].steps.filter(s=>s.type!=='warmup')
    expect(work).toHaveLength(5)
    expect(work.slice(0,4).every(s=>plannedSets(s)===1)).toBe(true)
    expect(work.at(-1)).toMatchObject({durationSec:300,optional:true})
    expect(next.days[0].steps.at(-1).durationSec).toBe(1200)
    expect(next.days[0].steps.some(s=>s.name==='Rückwärts-Ausfallschritte')).toBe(true)
  })
  it('keeps both fixed days full body, including a timed cardio choice and a rest day',()=>{
    const c=weeklyContext({owner:'connie',today:monday,history:[],basePlan:base,ownerOf:e=>e.owner,preference:{week:monday,target:2,repeat:true}})
    expect(c.goal).toBe(2)
    for(const [cardio,option] of Object.entries(balanceCardio)){
      const plans=previewWeek({...c,cardio},base)
      expect(plans.map(p=>p.weeklyFor.date)).toEqual([monday,'2026-12-09'])
      for(const p of plans){
        const steps=p.days[0].steps
        const work=steps.filter(s=>s.type!=='warmup' && s.type!=='cardio')
        expect(work.map(s=>s.name)).toEqual(expect.arrayContaining(['Rudern mit Hanteln','Brustdrücken am Boden',p.weeklyFor.slot===1?'Glute Bridge':'Rumänisches Kreuzheben mit Kurzhanteln']))
        expect(work.every(s=>plannedSets(s)===2)).toBe(true)
        expect(work.some(s=>s.type==='core')).toBe(true)
        expect(steps.at(-1).durationSec).toBe(option.minutes*60)
        expect(steps.at(-1).move).toBe(option.move)
      }
    }
  })
  it('supports one or three sessions and respects profile boundaries',()=>{
    expect(previewWeek(context(1),base)).toHaveLength(1)
    const plans=previewWeek(context(3,[entry(0,monday)]),base)
    expect(plans).toHaveLength(3)
    expect(plans[1].days[0].steps.filter(s=>s.type!=='warmup')).toHaveLength(4)
    expect(plans.every(p=>p.owner==='connie')).toBe(true)
  })
})

describe('Kurzhanteltraining zu Hause',()=>{
  it.each([1,2,3])('plans %i days without equipment or catch-up overload',target=>{
    const plans=previewWeek(ctx([],monday,target),basePlan)
    expect(plans).toHaveLength(target)
    const week=[]
    for(const plan of plans){
      const work=plan.days[0].steps.filter(s=>s.type!=='warmup')
      expect(work.length).toBeLessThanOrEqual(10)
      expect(new Set(work.map(s=>s.name)).size).toBe(work.length)
      expect(work.every(s=>plannedSets(s)===3 && [75,120].includes(s.restSec))).toBe(true)
      expect(work.find(s=>s.name.includes('Rudern')).restSec).toBe(120)
      expect(work.some(s=>s.type==='lower')).toBe(true)
      expect(work.some(s=>s.type==='core')).toBe(true)
      week.push(...work.map(s=>s.name))
    }
    expect(week).toEqual(expect.arrayContaining(['Reverse Curls','Wrist Curls','Seitheben','Brustdrücken am Boden']))
    expect(JSON.stringify([...plans,basePlan])).not.toMatch(/Hometrainer|Laufband|erhöhten Füßen|Hantelbank/)
  })
  it('uses the weaker weekly coverage and swaps instead of adding extra sets',()=>{
    const c=ctx([{owner:'rene',date:monday,programId:'extra',muscles:{chest:6}}])
    const plan=previewWeek({...c,flex:true,extras:['Reverse Crunches','Reverse Flys']},basePlan)[0]
    const work=plan.days[0].steps.filter(s=>s.type!=='warmup')
    expect(work[0].name).toBe('Rudern mit Hanteln')
    expect(work).toHaveLength(10)
    expect(work.map(s=>s.name)).toEqual(expect.arrayContaining(['Reverse Flys','Reverse Crunches']))
  })
})
