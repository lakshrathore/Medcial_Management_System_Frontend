import React from 'react';
import { Link } from 'react-router-dom';
import { card, PageTitle } from '../website/ui';
import { ImportButtons } from './DataImport';
import { IMPORT_TYPES } from './importTypes';

/** Admin → Import Data: sample files, export and import for all master data in one place. */
export default function ImportDataPage() {
  return (
    <div className="max-w-5xl">
      <PageTitle title="Import Data"
        subtitle="Add or update many records at once from Excel. Download a sample file, fill it in, save it as CSV and import it. Each import is checked first and nothing is saved if a row has a problem." />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Object.entries(IMPORT_TYPES).map(([type, t]) => (
          <div key={type} className={`${card} p-5 flex flex-col`}>
            <div className="flex items-center gap-3 mb-2">
              <span className="w-10 h-10 bg-blue-600/20 rounded-xl flex items-center justify-center text-xl">{t.icon}</span>
              <div>
                <h2 className="text-white font-semibold">{t.title}</h2>
                <Link to={t.page} className="text-blue-400 hover:underline text-xs">Open {t.title.toLowerCase()} →</Link>
              </div>
            </div>
            <p className="text-slate-400 text-sm mb-1">{t.intro}</p>
            <p className="text-slate-500 text-xs mb-4">
              Columns: {t.columns.map(([, h]) => h).join(', ')}
            </p>
            <div className="flex flex-wrap gap-2 mt-auto">
              <ImportButtons type={type} />
            </div>
          </div>
        ))}
      </div>
      <div className={`${card} p-4 mt-4 text-sm text-slate-400`}>
        <b className="text-slate-200">Have an .xls / .xlsx file?</b> Open it in Excel and choose File → Save As → <b>CSV UTF-8 (Comma delimited)</b>.
        Only the first sheet is saved, so keep the data on the first sheet. The heading row may use the client's own headings
        (e.g. “DOCTOR NAME (Compulsory)”): text in brackets is ignored.
      </div>
    </div>
  );
}
