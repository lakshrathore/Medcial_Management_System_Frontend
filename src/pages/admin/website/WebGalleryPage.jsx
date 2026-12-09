import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../../utils/api';
import {
  btn, cms, CrudManager, errMsg, PageTitle, Tabs, uploadImages,
} from './ui';
import { sizeLabel, sizeOf } from '../../../utils/imageSizes';

const albumFields = [
  { name: 'title', label: 'Album / event name', required: true, half: true, placeholder: 'Kisan Mela, Hisar' },
  { name: 'date_label', label: 'Date', half: true, placeholder: '14 Sep 2022' },
  { name: 'description', label: 'Description (optional)', type: 'textarea', rows: 2 },
];

const imageFields = [
  { name: 'image', label: 'Photo', type: 'image', required: true, size: 'gallery' },
  { name: 'caption', label: 'Caption' },
  { name: 'show_on_home', label: 'Show on home page gallery', type: 'bool', half: true },
];

function AlbumPhotos({ album }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const upload = async (files) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const names = await uploadImages(files);
      await api.post(cms(`/albums/${album.id}/images`), { images: names });
      toast.success(`${names.length} photo(s) added`);
      setReloadKey((k) => k + 1);
    } catch (e) { toast.error(errMsg(e, 'Upload failed')); }
    setBusy(false);
  };

  return (
    <div>
      <CrudManager
        entity="gallery-images"
        query={{ album_id: album.id }}
        reloadKey={reloadKey}
        fields={imageFields}
        layout="grid"
        thumb="image"
        title="Photos (drag to reorder)"
        addLabel="+ Add one"
        modalSize="md"
        itemTitle={(i) => i.caption || 'Photo'}
        itemSubtitle={(i) => (i.show_on_home ? '★ On home page' : '')}
        headerExtra={(
          <>
            <span className="text-xs text-gray-500">📐 Best: {sizeLabel(sizeOf('gallery'))}, max 5 MB each</span>
            <button className={btn.primary} disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : '⬆ Upload photos'}</button>
            <input ref={input} type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden
              onChange={(e) => { upload(e.target.files); e.target.value = ''; }} />
          </>
        )}
      />
    </div>
  );
}

export default function WebGalleryPage() {
  const [tab, setTab] = useState('albums');
  return (
    <div className="max-w-5xl">
      <PageTitle title="Gallery" subtitle="Albums appear on the Gallery page. Photos marked “Show on home” appear in the home page gallery strip." />
      <Tabs tabs={[['albums', 'Albums'], ['home', 'Home page photos']]} value={tab} onChange={setTab} />
      {tab === 'albums' ? (
        <CrudManager
          entity="albums"
          fields={albumFields}
          title="Albums"
          addLabel="+ New album"
          thumb="cover"
          modalSize="xl"
          itemTitle={(a) => a.title}
          itemSubtitle={(a) => [a.date_label, `${a.image_count} photo(s)`].filter(Boolean).join(' · ')}
        >
          {(album) => <AlbumPhotos album={album} />}
        </CrudManager>
      ) : (
        <CrudManager
          entity="gallery-images"
          query={{ show_on_home: 1, sort: 'home_order' }}
          orderField="home_order"
          canAdd={false}
          fields={imageFields}
          layout="grid"
          thumb="image"
          title="Home page photos – drag to set the order"
          emptyText="No photos marked “Show on home” yet. Open an album and edit a photo to add it."
          modalSize="md"
          itemTitle={(i) => i.caption || 'Photo'}
        />
      )}
    </div>
  );
}
