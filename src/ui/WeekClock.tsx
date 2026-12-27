import { memo } from 'react';
import { useGame } from '../app/store';
import { SPEED_STAGES, stageIndex } from '../app/speed';
import { DAY_START_HOUR, MINUTES_PER_DAY, clockMinutes } from '../sim/constants';
import { dayIndex } from '../sim/world';

export const WEEK_DAYS=['Mon','Tue','Wed','Thu','Fri'];
/** Minutes into the working day. The last minute of the week belongs to
 * Friday evening (8:00 pm), not to a sixth morning: a plain remainder read
 * it, and anything stamped at the week's end, as "Fri · 8:00 am". */
export function minuteOfDay(minute:number) {
  return minute-dayIndex(minute)*MINUTES_PER_DAY;
}
/** Minutes past 8 am on the clock, which shows a twelve-hour day (constants.ts clockMinutes). */
export function clockMinuteOfDay(minute:number) {
  return Math.floor(clockMinutes(minuteOfDay(minute)));
}
export function weekTime(minute:number) {
  const within=clockMinuteOfDay(minute), h=DAY_START_HOUR+Math.floor(within/60), m=within%60;
  return `${((h+11)%12)+1}:${String(m).padStart(2,'0')} ${h<12?'am':'pm'}`;
}

// Keep the engraved chapter ring out of the simulation's render loop.
const Dial = memo(function Dial() {
  return <g>
    <defs>
      <radialGradient id="clock-porcelain" cx=".46" cy=".44" r=".56">
        <stop stopColor="#fff9e8"/><stop offset=".68" stopColor="#f1e6cd"/>
        <stop offset=".89" stopColor="#e0d1b1"/><stop offset="1" stopColor="#9d8766"/>
      </radialGradient>
      <linearGradient id="clock-glass" x2=".4" y2="1">
        <stop stopColor="white" stopOpacity=".35"/><stop offset=".46" stopColor="white" stopOpacity=".03"/>
        <stop offset=".47" stopColor="white" stopOpacity="0"/>
      </linearGradient>
    </defs>
    <circle r="72" fill="url(#clock-porcelain)" stroke="#332719" strokeWidth="2"/>
    <g fill="none" stroke="#675941">
      <circle r="66" strokeWidth=".9"/>
      <circle r="60" strokeWidth=".6"/>
      <circle r="36" strokeWidth=".45" opacity=".55"/>
    </g>
    {Array.from({ length: 60 }, (_, i) =>
      <path key={i} d={i % 5 ? 'M0 -66v4' : 'M0 -66v7'}
        stroke={i === 0 ? '#972e1b' : '#192628'} strokeWidth={i % 5 ? 1 : 3}
        transform={`rotate(${i * 6})`}/>
    )}
    {Array.from({ length: 12 }, (_, i) => {
      const a = i * Math.PI / 6;
      return <text key={i} x={49 * Math.sin(a)} y={-49 * Math.cos(a) + 6.3}
        textAnchor="middle" fill={i ? '#17272a' : '#8d301e'}>{i || 12}</text>;
    })}
    <g fill="#9f733b" transform="translate(0 -22)">
      <path d="M-19 -3H-5L-3 0H-15ZM19 -3H5L3 0H15ZM-13 1H-4L-2 4H-9ZM13 1H4L2 4H9Z"/>
      <path d="M0 -5L4 0L0 6L-4 0Z" fill="#274344"/>
    </g>
  </g>;
});

/** Bottom-right dashboard clock and five-position accelerator. */
export function WeekClock() {
  const game = useGame();
  const {sim,speed,paused,speedUp,speedDown,finishingWeek}=game;
  if(!sim)return null;
  const minute=sim.world.minute, stage=stageIndex(speed), h=DAY_START_HOUR+clockMinuteOfDay(minute)/60;
  const day=WEEK_DAYS[dayIndex(minute)], time=weekTime(minute);
  const atMaximum=!paused&&(finishingWeek||stage===SPEED_STAGES.length-1);
  const state=finishingWeek?'Finishing week':paused?'Paused':speed===1?'Normal speed':`${speed} times speed`;
  return <section className="week-clock" aria-label={`Game clock: ${day}, ${time}, ${state}`} title={`${day} · ${time} · ${state}`}>
    <div className="clock-dial" role="img" aria-label={time}>
      <svg viewBox="-76 -76 152 152" aria-hidden>
        <Dial/>
        {/* The original's hands disappear while running flat out. */}
        {!atMaximum && <g className="clock-hands">
          <g transform={`rotate(${h * 30})`}>
            <path d="M0 -40L4 -27L2 8L0 11L-2 8L-4 -27Z" fill="#0c2429"/>
            <path d="M0 -36L2 -27L0 -6Z" fill="#597576"/>
          </g>
          <g transform={`rotate(${clockMinuteOfDay(minute) % 60 * 6})`}>
            <path d="M0 -63L2.3 -44L1.3 14H-1.3L-2.3 -44Z" fill="#9c2819"/>
            <circle cy="13" r="3" fill="none" stroke="#9c2819" strokeWidth="1.8"/>
          </g>
        </g>}
        <circle r="5" fill="#c49652" stroke="#392815" strokeWidth="1.2"/>
        <circle r="2.2" fill="#172226" stroke="#f4db9f" strokeWidth=".7"/>
        <circle r="70" fill="url(#clock-glass)"/>
      </svg>
    </div>
    <div className="clock-base">
      <div className="clock-day"><span>{day}</span><time>{time}</time></div>
      <div className="clock-shoulders">
        <button aria-label="Slower" title="Slower (<)" onClick={speedDown} disabled={stage === 0}>
          <svg viewBox="0 0 16 16" aria-hidden><path d="M3 8h10"/></svg>
        </button>
        <div className="clock-speed" aria-label={`Time speed: ${speed === 1 ? 'Normal' : `${speed} times`}`}>
          <b>{paused ? 'Paused' : atMaximum ? 'Max' : `${speed}×`}</b>
          <div aria-hidden>{SPEED_STAGES.map((s,i) => <i key={s} className={i <= stage ? 'lit' : ''}/>)}</div>
        </div>
        <button aria-label="Faster" title="Faster (>)" onClick={speedUp} disabled={stage === SPEED_STAGES.length - 1}>
          <svg viewBox="0 0 16 16" aria-hidden><path d="M3 8h10M8 3v10"/></svg>
        </button>
      </div>
    </div>
  </section>;
}
