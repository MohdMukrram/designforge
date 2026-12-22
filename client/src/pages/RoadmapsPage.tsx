import React, { useEffect, useState } from 'react';
import { CheckCircle2, BookOpen, ArrowRight, Sparkles, HelpCircle } from 'lucide-react';
import { api } from '../lib/api';
import { TopicItem } from '../types';
import { useAuth } from '../context/AuthContext';

export function RoadmapsPage() {
  const { user, openAuthModal, refreshUser } = useAuth();
  const [track, setTrack] = useState<'LLD' | 'HLD'>('LLD');
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [completed, setCompleted] = useState<string[]>([]);
  const [activeLesson, setActiveLesson] = useState<TopicItem['modules'][0]['lessons'][0] | null>(null);
  const [quizChoice, setQuizChoice] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const load = () => {
    api<{ topics: TopicItem[]; completedLessons: string[] }>(`/roadmaps?track=${track}`)
      .then((d) => {
        setTopics(d.topics);
        setCompleted(d.completedLessons || []);
        const firstLesson = d.topics[0]?.modules[0]?.lessons[0] || null;
        setActiveLesson(firstLesson);
        setQuizChoice({});
        setQuizSubmitted(false);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [track, user]); // eslint-disable-line react-hooks/exhaustive-deps

  const markComplete = async (lessonId: string) => {
    if (!user) {
      openAuthModal();
      return;
    }
    const res = await api<{ completedLessons: string[] }>(`/lessons/${lessonId}/complete`, { method: 'POST' });
    setCompleted(res.completedLessons);
    await refreshUser();
  };

  const totalLessons = topics.reduce((s, t) => s + t.modules.reduce((ms, m) => ms + m.lessons.length, 0), 0);
  const doneInTrack = topics.reduce(
    (s, t) => s + t.modules.reduce((ms, m) => ms + m.lessons.filter((l) => completed.includes(l.id)).length, 0),
    0
  );

  return (
    <div className="p-5 lg:p-7 max-w-[1400px] mx-auto space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">Guided Learning Roadmaps</h1>
          <p className="text-sm text-slate-400 mt-1">Structured mastery paths with concept explanations, visual examples, mini projects, and knowledge checks.</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex rounded-xl bg-[#0D1322] border border-[#1E2942] p-0.5">
            {(['LLD', 'HLD'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTrack(t)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${track === t ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                {t} Track
              </button>
            ))}
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#0D1322] border border-[#1E2942] text-xs font-mono text-emerald-300">
            {doneInTrack}/{totalLessons} done
          </div>
        </div>
      </div>

      {/* Stepper Path Header */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {topics.map((t, idx) => (
          <React.Fragment key={t.id}>
            <div className="shrink-0 px-3 py-2 rounded-xl bg-[#0D1322] border border-[#1E2942] text-xs">
              <div className="text-[10px] text-blue-400 font-bold uppercase">Step {idx + 1}</div>
              <div className="font-semibold text-white">{t.name}</div>
            </div>
            {idx < topics.length - 1 && <ArrowRight className="w-4 h-4 text-slate-600 shrink-0" />}
          </React.Fragment>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Curriculum Sidebar */}
        <div className="lg:col-span-4 space-y-3">
          {topics.map((topic) => (
            <div key={topic.id} className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-4 space-y-2.5">
              <div>
                <h2 className="text-sm font-bold text-white">{topic.name}</h2>
                <p className="text-[11px] text-slate-400 mt-0.5">{topic.description}</p>
              </div>
              {topic.modules.map((mod) => (
                <div key={mod.id} className="space-y-1.5 pt-2 border-t border-[#1E2942]">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-violet-300">{mod.title}</span>
                    <span className="text-slate-500">{mod.estimatedMins}m</span>
                  </div>
                  {mod.lessons.map((les) => {
                    const isDone = completed.includes(les.id);
                    return (
                      <button
                        key={les.id}
                        onClick={() => { setActiveLesson(les); setQuizChoice({}); setQuizSubmitted(false); }}
                        className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between cursor-pointer transition ${
                          activeLesson?.id === les.id
                            ? 'bg-blue-600/15 border-blue-500/50 text-white'
                            : 'bg-[#070B14] border-[#1E2942] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          {isDone ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <BookOpen className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                          <span className="truncate">{les.title}</span>
                        </span>
                        <span className="text-[10px] font-mono text-amber-300 shrink-0 ml-2">+{les.xpReward}</span>
                      </button>
                    );
                  })}
                  {mod.miniProject && (
                    <div className="p-2.5 rounded-lg bg-violet-500/5 border border-violet-500/20 text-[11px] text-violet-200 mt-1">
                      <div className="font-bold">Mini Project: {mod.miniProject.title}</div>
                      <div className="text-slate-400 mt-0.5">{mod.miniProject.description}</div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Lesson Viewer */}
        <div className="lg:col-span-8">
          {activeLesson ? (
            <div className="rounded-2xl border border-[#1E2942] bg-[#0D1322] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#1E2942]">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-blue-400">{track} Guided Lesson</div>
                  <h2 className="text-xl font-extrabold text-white mt-0.5">{activeLesson.title}</h2>
                </div>
                <button
                  onClick={() => markComplete(activeLesson.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                    completed.includes(activeLesson.id)
                      ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                      : 'bg-blue-600 hover:bg-blue-500 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {completed.includes(activeLesson.id) ? 'Completed' : `Mark Complete (+${activeLesson.xpReward} XP)`}
                </button>
              </div>

              <div className="space-y-2.5 text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                {activeLesson.contentMd.replace(/###\s*/g, '').replace(/####\s*/g, '').replace(/\*\*/g, '')}
              </div>

              {activeLesson.visualExample && (
                <div className="p-4 rounded-xl bg-[#070B14] border border-[#1E2942] space-y-2">
                  <div className="text-xs font-bold text-blue-300">{activeLesson.visualExample.title}</div>
                  <pre className="text-xs font-mono text-violet-200 overflow-x-auto">{activeLesson.visualExample.mermaid}</pre>
                  <div className="text-[11px] text-slate-400">{activeLesson.visualExample.caption}</div>
                </div>
              )}

              {activeLesson.exercise && (
                <div className="p-4 rounded-xl bg-amber-500/5 border border-amber-500/25 space-y-1">
                  <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5" /> Practical Exercise</div>
                  <p className="text-xs text-slate-200">{activeLesson.exercise.prompt}</p>
                  <p className="text-[11px] text-slate-400">Hint: {activeLesson.exercise.hint}</p>
                </div>
              )}

              {activeLesson.quiz && activeLesson.quiz.length > 0 && (
                <div className="p-4 rounded-xl bg-[#070B14] border border-[#1E2942] space-y-3">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5"><HelpCircle className="w-4 h-4 text-violet-400" /> Knowledge Check</div>
                  {activeLesson.quiz.map((q, qi) => (
                    <div key={qi} className="space-y-2">
                      <div className="text-xs font-semibold text-slate-200">{q.question}</div>
                      <div className="space-y-1.5">
                        {q.options.map((opt, oi) => {
                          const picked = quizChoice[qi] === oi;
                          const isCorrect = oi === q.correctIndex;
                          return (
                            <button
                              key={oi}
                              onClick={() => setQuizChoice((p) => ({ ...p, [qi]: oi }))}
                              className={`w-full text-left px-3 py-2 rounded-lg border text-xs cursor-pointer transition ${
                                quizSubmitted
                                  ? isCorrect
                                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                                    : picked
                                    ? 'bg-rose-500/15 border-rose-500/50 text-rose-200'
                                    : 'bg-[#0D1322] border-[#1E2942] text-slate-400'
                                  : picked
                                  ? 'bg-blue-600/20 border-blue-500 text-white'
                                  : 'bg-[#0D1322] border-[#1E2942] text-slate-300 hover:border-slate-500'
                              }`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {quizSubmitted && (
                        <div className="text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-2">
                          {q.explanation}
                        </div>
                      )}
                    </div>
                  ))}
                  <button
                    onClick={() => setQuizSubmitted(true)}
                    className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    Check Answer
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
