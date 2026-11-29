/**
 * DEV-ONLY: every stage of the Pibe, to review the drawing without waiting
 * for a hundred thousand registrations. 404 in production builds.
 */
import { notFound } from 'next/navigation';
import { PibeStages } from './stages';

export default function PibeGalleryPage() {
    if (process.env.NODE_ENV === 'production') notFound();
    return <PibeStages />;
}
