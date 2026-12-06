import React from 'react';
import { CrudManager, PageTitle } from './ui';

export function TestimonialsPage() {
  return (
    <div className="max-w-4xl">
      <PageTitle title="Testimonials" subtitle="Customer feedback shown in the “What our customers say” block." />
      <CrudManager
        entity="testimonials"
        title="Testimonials"
        addLabel="+ Add testimonial"
        thumb="photo"
        modalSize="md"
        fields={[
          { name: 'name', label: 'Customer name', required: true, half: true },
          { name: 'location', label: 'Village / city (optional)', half: true },
          { name: 'quote', label: 'Feedback', type: 'textarea', rows: 4, required: true },
          { name: 'rating', label: 'Stars (optional)', type: 'select', half: true, options: [1, 2, 3, 4, 5].map((n) => ({ value: n, label: '★'.repeat(n) })) },
          { name: 'photo', label: 'Photo (optional)', type: 'image', aspect: 'aspect-square' },
        ]}
        itemTitle={(t) => t.name}
        itemSubtitle={(t) => t.quote}
      />
    </div>
  );
}

export function PartnersPage() {
  return (
    <div className="max-w-4xl">
      <PageTitle title="Manufacturing Partners" subtitle="Rows of the certified partners table (Accreditation and Production pages)." />
      <CrudManager
        entity="partners"
        title="Partners"
        addLabel="+ Add partner"
        modalSize="md"
        fields={[
          { name: 'name', label: 'Manufacturer', required: true },
          { name: 'area', label: 'Area', half: true, placeholder: 'Karnal, Haryana' },
          { name: 'certificates', label: 'Certificates', half: true, placeholder: 'WHO, GMP, ISO Certified' },
        ]}
        itemTitle={(p) => p.name}
        itemSubtitle={(p) => [p.area, p.certificates].filter(Boolean).join(' · ')}
      />
    </div>
  );
}

export function CertificatesPage() {
  return (
    <div className="max-w-4xl">
      <PageTitle title="Certificates & Accreditations" subtitle="Upload a scan to show it on the Accreditation page. Without an image the certificate shows as a dashed “to be provided” card." />
      <CrudManager
        entity="certificates"
        title="Certificates"
        addLabel="+ Add certificate"
        layout="grid"
        thumb="image"
        modalSize="md"
        fields={[
          { name: 'title', label: 'Title', required: true },
          { name: 'description', label: 'Description', type: 'textarea', rows: 2 },
          { name: 'image', label: 'Scanned certificate', type: 'image', aspect: 'aspect-[3/4]' },
        ]}
        itemTitle={(c) => c.title}
        itemSubtitle={(c) => (c.image ? 'Image uploaded' : 'No image yet')}
      />
    </div>
  );
}
