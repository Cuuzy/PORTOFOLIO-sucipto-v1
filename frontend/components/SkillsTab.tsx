import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import backend from '@/lib/backend';
import type { ProfileData } from '~backend/profile/get_profile';
import type { SkillHistoryPoint } from '~backend/profile/get_skill_history';
import { ChevronDown, ChevronUp, Plus, Trash2, History } from 'lucide-react';

interface SkillsTabProps {
  profileData: ProfileData;
  onRefresh: () => Promise<void>;
}

interface SkillHistoryFormState {
  percentage: string;
  date: string;
  note: string;
}

export default function SkillsTab({ profileData, onRefresh }: SkillsTabProps) {
  const { toast } = useToast();
  const [expandedSkillId, setExpandedSkillId] = useState<number | null>(null);
  const [allHistory, setAllHistory] = useState<SkillHistoryPoint[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyForms, setHistoryForms] = useState<Record<number, SkillHistoryFormState>>({});
  const [addingForSkill, setAddingForSkill] = useState<number | null>(null);
  const [submittingForSkill, setSubmittingForSkill] = useState<number | null>(null);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    setHistoryLoading(true);
    try {
      const res = await backend.profile.getSkillHistory();
      setAllHistory(res.history);
    } catch (error) {
      console.error('Failed to load skill history:', error);
    } finally {
      setHistoryLoading(false);
    }
  };

  const getHistoryForSkill = (skillId: number) =>
    allHistory
      .filter(h => h.skillId === skillId)
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));

  const handleCreateSkill = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    try {
      await backend.profile.createSkill({
        name: formData.get('skillName') as string,
        percentage: parseInt(formData.get('skillPercentage') as string),
        category: formData.get('skillCategory') as string
      });
      toast({ title: 'Success', description: 'Skill added successfully' });
      await onRefresh();
      e.currentTarget.reset();
    } catch (error) {
      console.error('Failed to create skill:', error);
      toast({ title: 'Error', description: 'Failed to add skill', variant: 'destructive' });
    }
  };

  const handleDeleteSkill = async (id: number) => {
    try {
      await backend.profile.deleteSkill({ id });
      toast({ title: 'Success', description: 'Skill deleted successfully' });
      if (expandedSkillId === id) setExpandedSkillId(null);
      await onRefresh();
    } catch (error) {
      console.error('Failed to delete skill:', error);
      toast({ title: 'Error', description: 'Failed to delete skill', variant: 'destructive' });
    }
  };

  const toggleExpand = (id: number) => {
    setExpandedSkillId(prev => (prev === id ? null : id));
    setAddingForSkill(null);
  };

  const getForm = (skillId: number): SkillHistoryFormState =>
    historyForms[skillId] ?? { percentage: '', date: new Date().toISOString().slice(0, 10), note: '' };

  const setForm = (skillId: number, patch: Partial<SkillHistoryFormState>) => {
    setHistoryForms(prev => ({
      ...prev,
      [skillId]: { ...getForm(skillId), ...patch }
    }));
  };

  const handleAddHistory = async (skillId: number) => {
    const form = getForm(skillId);
    const percentage = parseInt(form.percentage);
    if (isNaN(percentage) || percentage < 0 || percentage > 100) {
      toast({ title: 'Error', description: 'Percentage must be 0–100', variant: 'destructive' });
      return;
    }
    if (!form.date) {
      toast({ title: 'Error', description: 'Date is required', variant: 'destructive' });
      return;
    }
    setSubmittingForSkill(skillId);
    try {
      await backend.profile.addSkillHistory({
        id: skillId,
        percentage,
        date: form.date,
        note: form.note || undefined
      });
      toast({ title: 'Success', description: 'History entry added' });
      setAddingForSkill(null);
      setHistoryForms(prev => ({ ...prev, [skillId]: { percentage: '', date: new Date().toISOString().slice(0, 10), note: '' } }));
      await loadHistory();
    } catch (error) {
      console.error('Failed to add skill history:', error);
      toast({ title: 'Error', description: 'Failed to add history entry', variant: 'destructive' });
    } finally {
      setSubmittingForSkill(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="bg-gray-800/50 border-gray-700">
        <CardHeader>
          <CardTitle className="text-white">Add New Skill</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateSkill} className="space-y-4">
            <div>
              <Label htmlFor="skillName" className="text-gray-300">Skill Name</Label>
              <Input id="skillName" name="skillName" className="bg-gray-700 border-gray-600 text-white" required />
            </div>
            <div>
              <Label htmlFor="skillPercentage" className="text-gray-300">Percentage (0-100)</Label>
              <Input id="skillPercentage" name="skillPercentage" type="number" min="0" max="100" className="bg-gray-700 border-gray-600 text-white" required />
            </div>
            <div>
              <Label htmlFor="skillCategory" className="text-gray-300">Category</Label>
              <select id="skillCategory" name="skillCategory" className="w-full bg-gray-700 border border-gray-600 text-white rounded-md px-3 py-2" required>
                <option value="general">General Skills</option>
                <option value="programming">Programming</option>
                <option value="design">Design</option>
                <option value="technical">Technical</option>
                <option value="marketing">Marketing</option>
                <option value="productivity">Productivity</option>
                <option value="management">Manajemen SDM</option>
              </select>
            </div>
            <Button type="submit" className="bg-teal-600 hover:bg-teal-700">Add Skill</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="bg-gray-800/50 border-gray-700">
        <CardHeader>
          <CardTitle className="text-white">Current Skills</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {profileData.skills.map(skill => {
              const isExpanded = expandedSkillId === skill.id;
              const history = getHistoryForSkill(skill.id);
              const isAddingHere = addingForSkill === skill.id;
              const form = getForm(skill.id);

              return (
                <div key={skill.id} className="bg-gray-700/30 rounded-lg overflow-hidden">
                  <div className="flex items-center justify-between p-4">
                    <div>
                      <h3 className="font-semibold text-white">{skill.name}</h3>
                      <p className="text-gray-400 text-sm">
                        {skill.percentage}% — {skill.category === 'management' ? 'Manajemen SDM' : skill.category}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-gray-400 hover:text-teal-400 hover:bg-gray-600/50"
                        onClick={() => toggleExpand(skill.id)}
                      >
                        <History className="w-4 h-4 mr-1" />
                        History
                        {isExpanded ? <ChevronUp className="w-3 h-3 ml-1" /> : <ChevronDown className="w-3 h-3 ml-1" />}
                      </Button>
                      <Button onClick={() => handleDeleteSkill(skill.id)} variant="destructive" size="sm">
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-gray-600/50 px-4 pb-4 pt-3 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-gray-400 text-xs font-medium uppercase tracking-wide">
                          {historyLoading ? 'Loading...' : `${history.length} milestone${history.length !== 1 ? 's' : ''}`}
                        </span>
                        {!isAddingHere && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-teal-400 hover:text-teal-300 hover:bg-teal-900/20 h-7 text-xs"
                            onClick={() => setAddingForSkill(skill.id)}
                          >
                            <Plus className="w-3 h-3 mr-1" />
                            Add Milestone
                          </Button>
                        )}
                      </div>

                      {isAddingHere && (
                        <div className="bg-gray-800/60 rounded-lg p-3 space-y-3 border border-teal-700/40">
                          <p className="text-teal-400 text-xs font-semibold uppercase tracking-wide">New Milestone</p>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <Label className="text-gray-400 text-xs">Percentage (0–100)</Label>
                              <Input
                                type="number"
                                min="0"
                                max="100"
                                value={form.percentage}
                                onChange={e => setForm(skill.id, { percentage: e.target.value })}
                                className="bg-gray-700 border-gray-600 text-white h-8 text-sm"
                                placeholder="e.g. 75"
                              />
                            </div>
                            <div>
                              <Label className="text-gray-400 text-xs">Date</Label>
                              <Input
                                type="date"
                                value={form.date}
                                onChange={e => setForm(skill.id, { date: e.target.value })}
                                className="bg-gray-700 border-gray-600 text-white h-8 text-sm"
                              />
                            </div>
                          </div>
                          <div>
                            <Label className="text-gray-400 text-xs">Note (optional)</Label>
                            <Input
                              value={form.note}
                              onChange={e => setForm(skill.id, { note: e.target.value })}
                              className="bg-gray-700 border-gray-600 text-white h-8 text-sm"
                              placeholder="e.g. Completed advanced course"
                            />
                          </div>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              className="bg-teal-600 hover:bg-teal-700 h-7 text-xs"
                              onClick={() => handleAddHistory(skill.id)}
                              disabled={submittingForSkill === skill.id}
                            >
                              {submittingForSkill === skill.id ? 'Saving...' : 'Save'}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-gray-400 hover:text-gray-200 h-7 text-xs"
                              onClick={() => setAddingForSkill(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}

                      {history.length === 0 && !historyLoading ? (
                        <p className="text-gray-500 text-xs text-center py-2">No history entries yet.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {history.map((entry, i) => (
                            <div key={i} className="flex items-center justify-between py-1.5 px-2 rounded bg-gray-700/40">
                              <div className="flex items-center gap-3">
                                <span className="text-teal-400 font-bold text-sm w-10 text-right">{entry.percentage}%</span>
                                <div>
                                  <span className="text-gray-300 text-xs">{entry.recordedAt}</span>
                                  {entry.note && (
                                    <span className="text-gray-500 text-xs ml-2">— {entry.note}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
