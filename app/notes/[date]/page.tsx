'use client';

import { useParams } from 'next/navigation';
import NoteDetail from '@/components/note-detail';

export default function NoteDatePage() {
  const { date } = useParams<{ date: string }>();
  return <NoteDetail date={date} />;
}
