interface RoomMenuProps {
  name: string
  streak: number
  xp: number
  topic: string | null
  onAsk: () => void
  onLesson: () => void
}

/** The wall boards, for when 3D is off: same options, plain cards. */
export function RoomMenu({ name, streak, xp, topic, onAsk, onLesson }: RoomMenuProps) {
  return (
    <div className="space-y-4 text-black">
      <div className="paper bg-white text-black rounded-2xl p-5 border border-slate-200">
        <h1 className="font-display text-2xl font-bold text-black">Hey {name}.</h1>
        <p className="text-sm text-slate-800 mt-0.5">What are we working on?</p>
      </div>

      <button
        type="button"
        onClick={onAsk}
        className="paper bg-white text-black rounded-2xl border border-slate-200 block w-full text-left p-5 cursor-pointer"
      >
        <span className="font-display text-lg font-bold text-black">Ask a question</span>
        <span className="block text-sm text-slate-800 mt-0.5">Type it or snap a photo.</span>
      </button>

      <button
        type="button"
        onClick={onLesson}
        disabled={!topic}
        className="paper bg-white text-black rounded-2xl border border-slate-200 block w-full text-left p-5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <span className="font-display text-lg font-bold text-black">
          {topic ? 'Continue lesson' : 'No lesson yet'}
        </span>
        <span className="block text-sm text-slate-800 mt-0.5">{topic ?? 'Ask a question first.'}</span>
      </button>

      <div className="paper bg-white text-black rounded-2xl border border-slate-200 p-5 flex gap-10">
        <div>
          <p className="font-display text-3xl font-bold text-black">{streak}</p>
          <p className="text-sm text-slate-800">day streak</p>
        </div>
        <div>
          <p className="font-display text-3xl font-bold text-black">{xp}</p>
          <p className="text-sm text-slate-800">XP</p>
        </div>
      </div>
    </div>
  )
}