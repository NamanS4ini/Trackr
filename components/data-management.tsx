'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Download, Upload } from 'lucide-react';
import { downloadBackup } from '@/lib/backup';
import { BackupStatus } from './backup-status';
import { storage } from '@/lib/storage';
import { ArchivedHabitsDialog } from './archived-habits-dialog';
import { ConfirmationPopover } from '@/components/ui/confirmation-popover';
import { Habit, HabitStats } from '@/lib/types';

interface DataManagementProps {
  habits?: Habit[];
  stats?: Record<string, HabitStats>;
  onUpdate?: (id: string, updates: Partial<Habit>) => void;
  onDelete?: (id: string) => void;
}

export function DataManagement({ habits = [], stats = {}, onUpdate = () => { }, onDelete = () => { } }: DataManagementProps) {
  const [importing, setImporting] = useState(false);

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        setImporting(true);
        const text = await file.text();
        const data = JSON.parse(text);

        if (data.habits && data.entries) {
          storage.importData(data);
          window.location.reload();
        } else {
          alert('Invalid backup file format');
        }
      } catch (error) {
        alert('Error importing data. Please check the file format.');
        console.error(error);
      } finally {
        setImporting(false);
      }
    };
    input.click();
  };

  return (
    <Card className="gap-0 py-0">
      <CardHeader className="p-4 sm:p-6">
        <CardTitle className="text-base sm:text-lg">Data management</CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
        <div className="space-y-3">
          <BackupStatus settings />
          <div className="flex flex-col sm:flex-row gap-2">
            <Button onClick={downloadBackup} variant="outline" className="gap-2 w-full sm:w-auto text-sm">
              <Download className="h-4 w-4" />
              Export Data
            </Button>
            <ConfirmationPopover
              trigger={
                <Button
                  variant="outline"
                  className="gap-2 w-full sm:w-auto text-sm"
                  disabled={importing}
                >
                  <Upload className="h-4 w-4" />
                  {importing ? 'Importing...' : 'Import Data'}
                </Button>
              }
              title="Restore a backup?"
              description="This replaces your habits and entries. If the backup includes tasks or daily notes, those will also be replaced."
              confirmLabel="Continue"
              onConfirm={handleImport}
              className="w-96"
            />
          </div>
          <div>
            <ArchivedHabitsDialog
              habits={habits}
              stats={stats}
              onUpdate={onUpdate}
              onDelete={onDelete}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Back up habits, entries, tasks, recurring schedules and daily notes as JSON. View archived years in the heatmap dropdown.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
