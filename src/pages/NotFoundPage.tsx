import {Compass} from 'lucide-react';
import {GlassButton} from '../components/ui/GlassButton';
import {GlassSurface} from '../components/ui/GlassSurface';
import {StatusBadge} from '../components/ui/StatusBadge';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-xl items-center justify-center px-4 py-12">
      <GlassSurface variant="frosted" className="w-full p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#57f1ff]/45 bg-[#19d9f2]/15 text-[#57f1ff]">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="flex justify-center">
          <StatusBadge tone="warning" label="HTTP 404 • Route Not Found" />
        </div>
        <h1 className="mt-4 text-[length:var(--type-page)] font-extrabold text-[#f7fcff]">
          Page Not Available
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#b9d0e2]">
          The requested address does not match an approved AC Scan2Print route.
          Return to the main site or open the Quick Print portal.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <GlassButton variant="primary" to="/quick-print">
            Go to Quick Print
          </GlassButton>
          <GlassButton variant="secondary" to="/">
            Return Home
          </GlassButton>
        </div>
      </GlassSurface>
    </div>
  );
}
