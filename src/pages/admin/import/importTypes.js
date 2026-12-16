// ═══════════════════════════════════════════════════════════════════════════════
// Spreadsheet import formats (Admin → Import Data). They follow the client's own sample
// sheets (Doctor / Drug / SALESMAN / Stockist Sample File.xls), so those sheets can be
// saved as CSV and imported as they are. Keys must match the backend (src/masterData.js).
//
// columns: [key, heading in the sample file, what to fill, example]
// aliases: other heading spellings → key (headings are compared lower-case, text in
//          brackets removed, spaces → _ ; e.g. "DOCTOR NAME (Name of the doctor…)" → doctor_name)
// ═══════════════════════════════════════════════════════════════════════════════

export const IMPORT_TYPES = {
  doctors: {
    title: 'Doctors',
    icon: '👨‍⚕️',
    noun: 'doctor',
    page: '/admin/doctors',
    intro: 'One row per doctor. An existing doctor with the same name and city is updated, otherwise a new one is added.',
    required: 'doctor_name',
    columns: [
      ['doctor_name', 'DOCTOR NAME', 'Required. Full name, without spelling mistakes.', 'Dr. Sample Sharma'],
      ['address', 'ADDRESS', 'Complete address of the clinic.', 'Near Bus Stand, Main Road'],
      ['city', 'CITY', 'City of the doctor. Used with the name to find an existing doctor.', 'Hisar'],
      ['state', 'STATE', 'State of the doctor.', 'Haryana'],
      ['division', 'DIVISION', 'Company division.', 'BRIO VET PHARMA'],
      ['speciality', 'SPECIALITY', 'Speciality of the doctor.', 'Veterinary Surgeon'],
      ['category', 'CATEGORY', 'Optional, e.g. USER / NON USER.', 'NON USER'],
      ['assigned_to', 'ASSIGNED TO', 'Manager or salesman responsible for the doctor.', 'VIKRAM SINGH'],
      ['zone', 'ZONE', 'Zone name.', 'INDIA'],
      ['phone', 'PHONE', 'Mobile number.', '9876500001'],
      ['email', 'EMAIL', 'Optional.', ''],
      ['clinic_name', 'CLINIC NAME', 'Optional clinic / hospital name.', 'Sample Pet Clinic'],
      ['area', 'AREA', 'Optional. Area (Admin → Areas) for visit planning; a new name creates the area.', ''],
    ],
    aliases: {
      name: 'doctor_name', doctor: 'doctor_name', specialization: 'speciality', specialty: 'speciality', mobile: 'phone',
      contact_no: 'phone', contact_number: 'phone', phone_no: 'phone', clinic: 'clinic_name', hospital: 'clinic_name', area_name: 'area',
    },
    sample: [
      {
        doctor_name: 'Dr. Sample Sharma', address: 'Near Bus Stand, Main Road', city: 'Hisar', state: 'Haryana', division: 'BRIO VET PHARMA',
        speciality: 'Veterinary Surgeon', category: 'USER', assigned_to: 'VIKRAM SINGH', zone: 'INDIA', phone: '9876500001', clinic_name: 'Sample Pet Clinic',
      },
      {
        doctor_name: 'Dr. Sample Singh', address: 'Mall Road', city: 'Patiala', state: 'Punjab', division: 'BRIO VET PHARMA',
        speciality: 'Livestock Officer', category: 'NON USER', assigned_to: 'VIKRAM SINGH', zone: 'INDIA', phone: '9876500002',
      },
    ],
    preview: ['doctor_name', 'city', 'speciality', 'assigned_to', 'phone'],
    stats: [['created', 'new doctors'], ['updated', 'doctors updated'], ['areas_created', 'new areas']],
  },

  salesmen: {
    title: 'Salesmen (MR)',
    icon: '🧑‍💼',
    noun: 'salesman',
    page: '/admin/workers',
    intro: 'One row per salesman. Each one becomes a Field Worker who can log in to the field app. An existing salesman with the same CODE is updated.',
    required: 'code',
    note: 'New salesmen log in with username = CODE and password = their CONTACT NO (or the PASSWORD column, if you fill it). Ask them to change it after the first login. Existing salesmen keep their password unless PASSWORD is filled.',
    columns: [
      ['code', 'CODE', 'Required. Unique code, no spaces. It is also the login username.', 'MR101'],
      ['name', 'NAME', 'Required for a new salesman.', 'MR. SAMPLE KUMAR'],
      ['email', 'EMAIL', 'Optional email.', 'sample.mr@example.com'],
      ['contact_no', 'CONTACT NO', 'Mobile number. Required for a new salesman (first password).', '9876500011'],
      ['city', 'CITY', '', 'HISAR'],
      ['state', 'STATE', '', 'HARYANA'],
      ['head_quarter', 'HEAD QUARTER', 'Head quarter town.', 'HISAR'],
      ['ex_station', 'EX-STATION', 'Ex-station towns.', ''],
      ['out_station', 'OUT-STATION', 'Out-station towns.', ''],
      ['division', 'DIVISION', 'Company division.', 'BRIO VET PHARMA'],
      ['designation', 'DESIGNATION', 'e.g. VSO, MANAGER.', 'VSO'],
      ['assigned_to', 'Assigned To', 'Manager the salesman reports to.', 'VIKRAM SINGH'],
      ['da_head_quarter', 'DA HEAD QUARTER', 'Daily allowance at head quarter (₹).', '100'],
      ['da_ex_station', 'DA EX STATION', 'Daily allowance at ex-station (₹).', ''],
      ['da_out_station', 'DA OUT STATION', 'Daily allowance at out-station (₹).', ''],
      ['da_intransit', 'DA INTRANSIT', 'Daily allowance in transit (₹).', ''],
      ['da_other', 'DA OTHER', 'Other daily allowance (₹).', ''],
      ['country', 'Country', '', 'INDIA'],
      ['password', 'PASSWORD', 'Optional login password (at least 4 characters). Blank = contact number for new salesmen.', ''],
    ],
    aliases: {
      mr_code: 'code', employee_code: 'code', username: 'code', salesman_name: 'name', mr_name: 'name', contact: 'contact_no', contact_number: 'contact_no',
      mobile: 'contact_no', phone: 'contact_no', headquarter: 'head_quarter', hq: 'head_quarter', exstation: 'ex_station', outstation: 'out_station',
      reports_to: 'assigned_to', manager: 'assigned_to', da_headquarter: 'da_head_quarter', da_hq: 'da_head_quarter', da_exstation: 'da_ex_station',
      da_outstation: 'da_out_station', da_in_transit: 'da_intransit',
    },
    sample: [
      {
        code: 'MR101', name: 'MR. SAMPLE KUMAR', email: 'sample.mr@example.com', contact_no: '9876500011', city: 'HISAR', state: 'HARYANA',
        head_quarter: 'HISAR', division: 'BRIO VET PHARMA', designation: 'VSO', assigned_to: 'VIKRAM SINGH', da_head_quarter: '100', country: 'INDIA',
      },
      {
        code: 'MR102', name: 'MR. SAMPLE SINGH', contact_no: '9876500012', city: 'PATIALA', state: 'PUNJAB', head_quarter: 'PATIALA',
        division: 'BRIO VET PHARMA', designation: 'VSO', assigned_to: 'VIKRAM SINGH', da_head_quarter: '100', country: 'INDIA',
      },
    ],
    preview: ['code', 'name', 'contact_no', 'head_quarter', 'designation'],
    stats: [['created', 'new salesmen'], ['updated', 'salesmen updated']],
  },

  drugs: {
    title: 'Drugs',
    icon: '💊',
    noun: 'drug',
    page: '/admin/drugs',
    intro: 'One row per product and pack size. An existing drug with the same PRODUCT NAME is updated. Write SAMPLE in the MRP column for free samples: they are also added to the sample list the field staff choose from.',
    required: 'product_name',
    columns: [
      ['product_name', 'PRODUCT NAME', 'Required. Name with pack size.', 'SAMPLE TONIC LIQ. 500ML.'],
      ['mrp', 'MRP', 'Required: MRP in ₹, or SAMPLE for a free sample.', '180'],
      ['pts', 'PTS', 'Price to stockist (₹).', '115'],
      ['ptr', 'PTR', 'Price to retailer (₹).', '126.5'],
      ['ptd', 'PTD', 'Price to distributor (₹).', ''],
      ['division_name', 'DIVISION NAME', 'Company division.', 'BRIO VET PHARMA'],
    ],
    aliases: {
      name: 'product_name', product: 'product_name', drug_name: 'product_name', drug: 'product_name', item_name: 'product_name',
      division: 'division_name', price_to_stockist: 'pts', price_to_retailer: 'ptr', price_to_distributor: 'ptd',
    },
    sample: [
      { product_name: 'SAMPLE TONIC LIQ. 500ML.', mrp: '180', pts: '115', ptr: '126.5', division_name: 'BRIO VET PHARMA' },
      { product_name: 'SAMPLE TONIC LIQ. 1 LITRE.', mrp: '330', pts: '218', ptr: '240', division_name: 'BRIO VET PHARMA' },
      { product_name: 'SAMPLE BOLUS 2BOLUS.', mrp: '98', pts: '53', ptr: '65.3', division_name: 'BRIO VET PHARMA' },
      { product_name: 'SAMPLE TONIC LIQ. 500ML. SAMPLE', mrp: 'SAMPLE', division_name: 'BRIO VET PHARMA' },
    ],
    preview: ['product_name', 'mrp', 'pts', 'ptr', 'division_name'],
    stats: [['created', 'new drugs'], ['updated', 'drugs updated'], ['samples_added', 'added to the sample list']],
  },

  stockists: {
    title: 'Stockists & Chemists',
    icon: '🏪',
    noun: 'stockist',
    page: '/admin/stockists',
    intro: 'One row per stockist or chemist. An existing one with the same name and city is updated.',
    required: 'stockist_name',
    columns: [
      ['stockist_name', 'Stockist Name', 'Required.', 'Sample Medical Agencies'],
      ['contact_person', 'Contact Person', '', 'Ramesh Kumar'],
      ['contact_number', 'Contact Number', '', '9876500021'],
      ['email', 'Email', '', ''],
      ['address', 'Address', '', 'Shop 12, Grain Market'],
      ['city', 'City', 'Required.', 'Hisar'],
      ['division_names', 'Division Names', 'Required for a new stockist.', 'BRIO VET PHARMA'],
      ['zone_names', 'Zone Names', 'Required for a new stockist.', 'INDIA'],
      ['type', 'Type (Stockist/Chemist)', 'Required for a new one: Stockist or Chemist.', 'Stockist'],
    ],
    aliases: {
      name: 'stockist_name', stockist: 'stockist_name', firm_name: 'stockist_name', party_name: 'stockist_name', chemist_name: 'stockist_name',
      contact_no: 'contact_number', phone: 'contact_number', mobile: 'contact_number', division: 'division_names', divisions: 'division_names',
      division_name: 'division_names', zone: 'zone_names', zones: 'zone_names', zone_name: 'zone_names',
    },
    sample: [
      {
        stockist_name: 'Sample Medical Agencies', contact_person: 'Ramesh Kumar', contact_number: '9876500021', address: 'Shop 12, Grain Market',
        city: 'Hisar', division_names: 'BRIO VET PHARMA', zone_names: 'INDIA', type: 'Stockist',
      },
      {
        stockist_name: 'Sample Vet Chemist', contact_person: 'Suresh', contact_number: '9876500022', address: 'Railway Road',
        city: 'Kaithal', division_names: 'BRIO VET PHARMA', zone_names: 'INDIA', type: 'Chemist',
      },
    ],
    preview: ['stockist_name', 'city', 'contact_number', 'type'],
    stats: [['created', 'new stockists'], ['updated', 'stockists updated']],
  },
};
