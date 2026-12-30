import React, { createContext, useContext, useState, useEffect } from 'react';

export type Language = 'id' | 'en';

export interface Translations {
  [key: string]: {
    id: string;
    en: string;
  };
}

export const translations: Translations = {
  // Navigation & Menu
  nav_dashboard: { id: 'Beranda', en: 'Dashboard' },
  nav_products: { id: 'Produk', en: 'Products' },
  nav_orders: { id: 'Pesanan', en: 'Orders' },
  nav_layout: { id: 'Layout Toko', en: 'Store Layout' },
  nav_payments_shipping: { id: 'Pembayaran & Pengiriman', en: 'Payment & Shipping' },
  nav_payment: { id: 'Pembayaran', en: 'Payment' },
  nav_shipping: { id: 'Pengiriman', en: 'Shipping' },
  nav_billing: { id: 'Paket Langganan', en: 'Billing Plan' },
  nav_template_website: { id: 'Template Website', en: 'Website Templates' },
  nav_settings: { id: 'Pengaturan Toko', en: 'Store Settings' },
  nav_tickets: { id: 'Tiket Bantuan', en: 'Support Tickets' },
  nav_messages: { id: 'Pesan Masuk', en: 'Messages' },
  nav_vouchers: { id: 'Voucher Promo', en: 'Promo Vouchers' },
  nav_community: { id: 'Komunitas', en: 'Community' },
  integrations_title: { id: 'Integrasi', en: 'Integrations' },
  payment_title: { id: 'Pembayaran', en: 'Payment' },
  nav_logout: { id: 'Keluar', en: 'Logout' },
  nav_view_store: { id: 'Lihat Toko', en: 'View Store' },
  nav_store_active: { id: 'Toko Online Aktif', en: 'Store Online' },
  nav_switch_lang: { id: 'Ganti Bahasa', en: 'Switch Language' },

  // TopBar & User
  store_owner: { id: 'Pemilik Toko', en: 'Store Owner' },
  account_role: { id: 'Peran Akun:', en: 'Account Role:' },
  account_status: { id: 'Status Akun:', en: 'Account Status:' },
  verified: { id: 'Terverifikasi', en: 'Verified' },
  open_menu: { id: 'Buka Menu', en: 'Open Menu' },

  // Dashboard
  dashboard_title: { id: 'Beranda', en: 'Dashboard' },
  live_store_active: { id: 'Toko Online Aktif', en: 'Online Store Active' },
  auto_update: { id: 'Auto Update', en: 'Auto Update' },
  wallet_active_balance: { id: 'Saldo Toko Aktif (Siap Ditarik)', en: 'Active Store Balance (Ready to Withdraw)' },
  wallet_and_withdraw: { id: 'Dompet & Tarik Dana', en: 'Wallet & Withdraw' },
  stat_incoming_orders: { id: 'Pesanan Masuk', en: 'Incoming Orders' },
  stat_today_sales: { id: 'Penjualan Hari Ini', en: 'Today\'s Sales' },
  stat_total_products: { id: 'Total Produk', en: 'Total Products' },
  stat_low_stock: { id: 'Stok Menipis', en: 'Low Stock Alert' },
  stat_orders_helper: { id: 'Segera kemas & kirimkan resi', en: 'Pack & ship tracking number' },
  stat_sales_helper: { id: 'Total omset transaksi sukses', en: 'Total completed transaction revenue' },
  stat_products_helper: { id: 'Barang aktif di etalase', en: 'Active items in storefront' },
  stat_stock_alert_helper: { id: 'Segera lakukan restock barang', en: 'Restock items soon' },
  stat_stock_safe_helper: { id: 'Semua stok produk aman', en: 'All product stock is safe' },
  unit_orders: { id: 'Pesanan', en: 'Orders' },
  unit_products: { id: 'Produk', en: 'Products' },
  unit_transactions: { id: 'Transaksi', en: 'Transactions' },
  sales_summary: { id: 'Ringkasan Penjualan', en: 'Sales Summary' },
  realtime_data: { id: 'Data Real-time', en: 'Real-time Data' },
  recent_orders: { id: 'Pesanan Terbaru', en: 'Recent Orders' },
  view_all: { id: 'Lihat Semua', en: 'View All' },
  period_today: { id: 'Hari Ini', en: 'Today' },
  period_7days: { id: '7 Hari', en: '7 Days' },
  period_30days: { id: '30 Hari', en: '30 Days' },
  period_this_year: { id: 'Tahun Ini', en: 'This Year' },
  period_prefix: { id: 'Periode:', en: 'Period:' },
  total_turnover: { id: 'Total Omset', en: 'Total Revenue' },
  total_successful_orders: { id: 'Total Pesanan Sukses', en: 'Total Completed Orders' },
  aov_label: { id: 'Rata-rata Nilai Order (AOV)', en: 'Average Order Value (AOV)' },
  chart_revenue_title: { id: 'Grafik Omset Transaksi', en: 'Transaction Revenue Chart' },
  sales_activity: { id: 'Aktivitas Penjualan', en: 'Sales Activity' },
  sales_nominal: { id: 'Nominal Penjualan', en: 'Sales Revenue' },
  successful_orders: { id: 'pesanan sukses', en: 'completed orders' },
  select_sales_period: { id: 'Pilih Periode Penjualan', en: 'Select Sales Period' },
  no_orders_yet: { id: 'Belum ada pesanan masuk', en: 'No incoming orders yet' },
  no_orders_today: { id: 'Belum ada pesanan masuk hari ini.', en: 'No incoming orders today.' },
  all_stock_safe: { id: 'Semua stok produk aman', en: 'All product stock is safe' },
  no_stock_below_5: { id: 'Tidak ada produk dengan stok di bawah 5', en: 'No products with stock below 5' },
  stock_remaining: { id: 'Sisa', en: 'Left' },
  manage_stock_restock: { id: 'Kelola Stok & Restock', en: 'Manage Stock & Restock' },
  table_order_no: { id: 'No. Pesanan', en: 'Order No.' },
  table_customer: { id: 'Pembeli', en: 'Customer' },
  table_product: { id: 'Produk', en: 'Product' },
  table_total: { id: 'Total', en: 'Total' },
  table_payment_method: { id: 'Metode Bayar', en: 'Payment Method' },
  table_status: { id: 'Status', en: 'Status' },
  table_action: { id: 'Aksi', en: 'Action' },
  details: { id: 'Rincian', en: 'Details' },
  manage_order: { id: 'Kelola Pesanan', en: 'Manage Order' },
  other_items: { id: 'item lainnya', en: 'other items' },
  manage_products: { id: 'Ubah Produk', en: 'Edit Product' },
  stock_label: { id: 'Stok:', en: 'Stock:' },

  // Products Page
  products_title: { id: 'Produk', en: 'Products' },
  add_product: { id: 'Tambah Produk', en: 'Add Product' },
  add_product_title: { id: 'Tambah Produk Baru', en: 'Add New Product' },
  edit_product_title: { id: 'Edit Produk', en: 'Edit Product' },
  search_product_placeholder: { id: 'Cari nama produk, SKU, atau kategori...', en: 'Search product name, SKU, or category...' },
  all_categories: { id: 'Semua Kategori', en: 'All Categories' },
  product_name: { id: 'Nama Produk', en: 'Product Name' },
  product_name_placeholder: { id: 'Contoh: Kemeja Batik Tulis Sutra Parang', en: 'e.g., Silk Batik Long Sleeve Shirt' },
  product_category: { id: 'Kategori Produk', en: 'Product Category' },
  category: { id: 'Kategori', en: 'Category' },
  price: { id: 'Harga', en: 'Price' },
  stock: { id: 'Stok', en: 'Stock' },
  status: { id: 'Status', en: 'Status' },
  actions: { id: 'Aksi', en: 'Actions' },
  active: { id: 'Aktif', en: 'Active' },
  inactive: { id: 'Nonaktif', en: 'Inactive' },
  edit: { id: 'Ubah', en: 'Edit' },
  delete: { id: 'Hapus', en: 'Delete' },
  cancel: { id: 'Batal', en: 'Cancel' },
  product_photo: { id: 'Foto Produk', en: 'Product Photos' },
  cover_photo: { id: 'Foto Sampul (Utama)', en: 'Cover Photo (Main)' },
  add_more_photos: { id: 'Tambah Foto Lain', en: 'Add More Photos' },
  select_product_photo: { id: 'Pilih Foto Produk', en: 'Choose Product Photo' },
  browse_file: { id: 'Jelajahi File', en: 'Browse File' },
  product_photo_list: { id: 'Daftar Foto Produk', en: 'Product Photo List' },
  click_to_preview: { id: 'Klik foto untuk pratinjau', en: 'Click photo to preview' },
  main_badge: { id: 'Utama', en: 'Main' },
  main_product_info: { id: 'Informasi Utama Produk', en: 'Main Product Information' },
  selling_price: { id: 'Harga Produk (Rp)', en: 'Product Price (IDR)' },
  selling_price_placeholder: { id: 'Contoh: 150.000', en: 'e.g., 150,000' },
  stock_amount: { id: 'Jumlah Stok', en: 'Stock Quantity' },
  item_weight: { id: 'Berat Barang (Gram)', en: 'Item Weight (Grams)' },
  item_weight_placeholder: { id: 'Contoh: 250', en: 'e.g., 250' },
  product_full_desc: { id: 'Deskripsi Lengkap Produk', en: 'Full Product Description' },
  product_desc_placeholder_detail: { id: 'Jelaskan keunggulan, bahan material, ukuran detail, dan instruksi perawatan produk...', en: 'Describe features, materials, size specifications, and care instructions...' },
  btn_save_product: { id: 'Simpan Produk', en: 'Save Product' },
  no_products_found: { id: 'Tidak ada produk yang cocok', en: 'No products found' },

  // Orders Page
  orders_title: { id: 'Daftar Pesanan Masuk', en: 'Incoming Orders' },
  filter_all: { id: 'Semua', en: 'All' },
  filter_new: { id: 'Baru', en: 'New' },
  filter_processing: { id: 'Diproses', en: 'Processing' },
  filter_shipped: { id: 'Dikirim', en: 'Shipped' },
  filter_completed: { id: 'Selesai', en: 'Completed' },
  filter_cancelled: { id: 'Dibatalkan', en: 'Cancelled' },
  search_orders_placeholder: { id: 'Cari nomor pesanan, nama pembeli, nomor WA, atau resi...', en: 'Search order number, customer name, WhatsApp, or tracking...' },
  all_payments: { id: 'Semua Pembayaran', en: 'All Payments' },
  all_couriers: { id: 'Semua Kurir', en: 'All Couriers' },
  contact_buyer: { id: 'Hubungi Pembeli', en: 'Contact Buyer' },
  process_shipping: { id: 'Proses Pengiriman', en: 'Process Shipping' },
  total_payment: { id: 'Total Pembayaran', en: 'Total Payment' },
  buyer_note: { id: 'Catatan Pembeli:', en: 'Buyer Note:' },
  order_paid: { id: 'Sudah Dibayar', en: 'Paid' },
  order_unpaid: { id: 'Belum Dibayar', en: 'Unpaid' },
  chat_buyer: { id: 'Chat Pembeli', en: 'Chat Buyer' },
  copy_resi: { id: 'Salin Resi', en: 'Copy Tracking' },
  copied: { id: 'Tersalin', en: 'Copied' },
  check_tracking: { id: 'Cek Tracking', en: 'Track Order' },
  label_pdf: { id: 'Label PDF', en: 'PDF Label' },
  detail_and_track: { id: 'Detail & Lacak', en: 'Details & Track' },
  detail_short: { id: 'Detail', en: 'Detail' },
  arrange_shipping: { id: 'Atur Pengiriman', en: 'Arrange Shipment' },
  mark_completed: { id: 'Tandai Selesai', en: 'Mark Completed' },
  order_completed: { id: 'Pesanan Selesai', en: 'Order Completed' },
  no_orders_found: { id: 'Tidak ada pesanan ditemukan', en: 'No orders found' },
  no_orders_desc: { id: 'Pesanan baru dari pembeli di toko online Anda akan otomatis masuk dan tampil di halaman ini.', en: 'New orders from buyers in your online store will automatically appear on this page.' },
  items_count: { id: 'produk', en: 'items' },
  courier_colon: { id: 'Kurir:', en: 'Courier:' },
  resi_colon: { id: 'Resi', en: 'Tracking' },
  close: { id: 'Tutup', en: 'Close' },
  label_and_receipt: { id: 'Label Pengiriman & Struk', en: 'Shipping Label & Receipt' },
  print_thermal_receipt: { id: 'Cetak Struk Thermal', en: 'Print Thermal Receipt' },

  // Payment & Shipping Page
  payments_shipping_title: { id: 'Pembayaran & Pengiriman', en: 'Payment & Shipping' },
  payment_gateways: { id: 'Metode Pembayaran', en: 'Payment Methods' },
  shipping_services: { id: 'Kurir Ekspedisi', en: 'Shipping Couriers' },
  connect_service: { id: 'Sambungkan', en: 'Connect' },
  connected: { id: 'Terhubung', en: 'Connected' },

  // Settings Page
  settings_title: { id: 'Pengaturan', en: 'Settings' },
  store_information: { id: 'Informasi Toko', en: 'Store Information' },
  store_information_online: { id: 'Informasi Toko Online', en: 'Online Store Information' },
  create_store_title: { id: 'Buat Toko Online', en: 'Create Online Store' },
  fill_store_data: { id: 'Isi Data Toko Anda', en: 'Fill in Your Store Details' },
  fill_store_data_desc: { id: 'Lengkapi identitas toko dan alamat lengkap operasional usaha Anda', en: 'Complete your store identity and full operational address' },
  open_store_browser: { id: 'Buka Toko di Browser', en: 'Open Store in Browser' },
  badge_store_active: { id: 'Etalase Aktif', en: 'Storefront Active' },
  badge_store_draft: { id: 'Draf (Belum Publikasi)', en: 'Draft (Unpublished)' },
  store_name: { id: 'Nama Toko', en: 'Store Name' },
  store_name_umkm: { id: 'Nama Toko UMKM', en: 'MSME Store Name' },
  store_name_placeholder: { id: 'Masukkan nama toko online Anda', en: 'Enter your online store name' },
  store_tagline: { id: 'Tagline Singkat', en: 'Short Tagline' },
  store_tagline_placeholder: { id: 'Misal: Toko Resmi Oleh-oleh Khas Nusantara', en: 'e.g., Official Nusantara Souvenir Store' },
  store_desc: { id: 'Deskripsi Toko', en: 'Store Description' },
  store_desc_placeholder: { id: 'Tuliskan deskripsi singkat mengenai produk dan keunggulan toko Anda...', en: 'Write a brief description about your products and advantages...' },
  store_phone: { id: 'Nomor WhatsApp Pemilik', en: 'Owner WhatsApp Number' },
  store_wa_number: { id: 'Nomor WhatsApp Toko', en: 'Store WhatsApp Number' },
  store_wa_placeholder: { id: 'Contoh: 081234567890', en: 'e.g., 081234567890' },
  store_category: { id: 'Kategori Usaha UMKM', en: 'MSME Business Category' },
  store_category_select: { id: '-- Pilih Kategori Usaha --', en: '-- Select Business Category --' },
  store_category_help: { id: 'Kategori utama usaha Anda untuk memudahkan pengelompokan dan kurasi etalase.', en: 'Your primary business category to facilitate grouping and storefront curation.' },
  store_operational_address: { id: 'Alamat Lengkap Operasional Toko', en: 'Full Operational Store Address' },
  store_address_step_hint: { id: 'Pilih berurutan: Provinsi ➔ Kabupaten ➔ Kecamatan ➔ Desa', en: 'Select in order: Province ➔ City/Regency ➔ District ➔ Village' },
  store_province: { id: 'Provinsi', en: 'Province' },
  store_select_province: { id: '-- Pilih Provinsi --', en: '-- Select Province --' },
  store_city: { id: 'Kabupaten / Kota', en: 'City / Regency' },
  store_select_city_first: { id: '-- Pilih Provinsi Terlebih Dahulu --', en: '-- Select Province First --' },
  store_select_city: { id: '-- Pilih Kabupaten / Kota --', en: '-- Select City / Regency --' },
  store_district: { id: 'Kecamatan', en: 'District' },
  store_select_district_first: { id: '-- Pilih Kabupaten Dahulu --', en: '-- Select City/Regency First --' },
  store_select_district: { id: '-- Pilih Kecamatan --', en: '-- Select District --' },
  store_village: { id: 'Desa / Kelurahan', en: 'Village / Sub-district' },
  store_select_village_first: { id: '-- Pilih Kecamatan Dahulu --', en: '-- Select District First --' },
  store_select_village: { id: '-- Pilih Desa / Kelurahan --', en: '-- Select Village / Sub-district --' },
  store_postal_code: { id: 'Kode Pos', en: 'Postal Code' },
  store_select_postal_code_first: { id: '-- Pilih Kelurahan Terlebih Dahulu --', en: '-- Select Village First --' },
  store_loading_postal_code: { id: '-- Memuat Pilihan Kode Pos... --', en: '-- Loading Postal Codes... --' },
  store_postal_code_not_available: { id: '-- Kode Pos Tidak Tersedia --', en: '-- Postal Code Not Available --' },
  store_select_postal_code: { id: '-- Pilih Kode Pos --', en: '-- Select Postal Code --' },
  store_postal_code_help: { id: 'Pilih kode pos dari dropdown sesuai kelurahan yang Anda tentukan.', en: 'Select postal code from dropdown according to your selected village.' },
  store_street_address: { id: 'Alamat (Nama Jalan, No. Bangunan, RT/RW)', en: 'Address (Street Name, Building No., Unit)' },
  store_street_address_placeholder: { id: 'Contoh: Jl. Riau No. 112, RT 03/RW 02', en: 'e.g., Jl. Riau No. 112, RT 03/RW 02' },
  store_address_detail: { id: 'Detail Alamat (Patokan / Blok / Gedung / Unit)', en: 'Address Details (Landmark / Block / Building / Unit)' },
  store_address_detail_placeholder: { id: 'Contoh: Ruko Sentra Niaga Blok B-12, Seberang Taman Fotografi', en: 'e.g., Ruko Sentra Niaga Block B-12, Across from the park' },
  store_address: { id: 'Alamat Toko', en: 'Store Address' },
  store_slug: { id: 'Domain / URL Toko', en: 'Store URL / Slug' },
  save_changes: { id: 'Simpan Perubahan', en: 'Save Changes' },
  saving: { id: 'Menyimpan...', en: 'Saving...' },
  btn_create_store_now: { id: 'Buat Toko Sekarang', en: 'Create Store Now' },
  store_created_success: { id: '🎉 Toko berhasil dibuat!', en: '🎉 Store created successfully!' },
  store_address_autofilled_info: { id: '📍 Alamat & wilayah otomatis terisi dari titik peta!', en: '📍 Address & region automatically filled from map point!' },
  settings_saved_notif: { id: 'Pengaturan toko berhasil disimpan!', en: 'Store settings saved successfully!' },

  // UMKM Categories
  cat_culinary: { id: 'Kuliner & Minuman', en: 'Food & Beverage' },
  cat_fashion: { id: 'Fashion & Pakaian', en: 'Fashion & Apparel' },
  cat_beauty: { id: 'Kecantikan & Perawatan', en: 'Beauty & Personal Care' },
  cat_electronics: { id: 'Elektronik & Gadget', en: 'Electronics & Gadgets' },
  cat_crafts: { id: 'Kerajinan & Kriya', en: 'Crafts & Handmade' },
  cat_health: { id: 'Kesehatan & Farmasi', en: 'Health & Pharmacy' },
  cat_agriculture: { id: 'Pertanian & Peternakan', en: 'Agriculture & Livestock' },
  cat_services: { id: 'Jasa & Layanan', en: 'Services' },
  cat_retail: { id: 'UMKM & Retail', en: 'MSME & Retail' },
  cat_other: { id: 'Lainnya', en: 'Others' },

  // Location Map Picker
  map_pin_accuracy: { id: 'Titik Keakuratan Lokasi Toko (Peta GPS)', en: 'Store Location Accuracy Point (GPS Map)' },
  map_autofill_badge: { id: 'Auto-Fill Alamat', en: 'Auto-Fill Address' },
  map_drag_instruction: { id: 'Klik atau geser pin merah pada peta. Alamat, kelurahan, kecamatan, dan kota akan terisi otomatis!', en: 'Click or drag the red pin on the map. Address, village, district, and city will auto-fill!' },
  map_searching_gps: { id: 'Mencari GPS...', en: 'Searching GPS...' },
  map_get_my_gps: { id: 'Ambil Titik GPS Saya', en: 'Get My GPS Location' },
  map_search_placeholder: { id: 'Ketik nama jalan, gedung, kampus, atau patokan lokasi untuk mencari...', en: 'Search street, building, campus, or landmark...' },
  map_detecting_address: { id: 'Mendeteksi alamat dari titik peta...', en: 'Detecting address from map pin...' },
  map_autofill_success_label: { id: 'Alamat terisi otomatis:', en: 'Address auto-filled:' },
  map_click_drag_hint: { id: 'Klik peta atau geser pin merah untuk ubah titik', en: 'Click map or drag the red pin to change location' },
  // Store Setup Wizard (StoreLayoutSetupWizard)
  wizard_step_1_title: { id: 'Langkah 1: Identitas & Informasi Toko', en: 'Step 1: Store Identity & Information' },
  wizard_step_1_subtitle: { id: 'Atur nama, kategori, dan kontak resmi toko online UMKM Anda.', en: 'Set the name, category, and official contact for your online store.' },
  wizard_step_2_title: { id: 'Langkah 2: Pilih Template Desain Toko', en: 'Step 2: Choose Store Design Template' },
  wizard_step_2_subtitle: { id: 'Pilih gaya tampilan visual yang sesuai dengan bidang usaha Anda.', en: 'Choose a visual style that matches your business.' },
  wizard_step_3_title: { id: 'Langkah 3: Men-generate Website Toko', en: 'Step 3: Generating Store Website' },
  wizard_step_3_subtitle: { id: 'Sistem sedang menyiapkan struktur, tema, dan katalog website Anda.', en: 'The system is preparing your website structure, theme, and catalog.' },
  wizard_nav_name_info: { id: 'Nama & Info', en: 'Name & Info' },
  wizard_nav_choose_template: { id: 'Pilih Template', en: 'Choose Template' },
  wizard_nav_generate_web: { id: 'Generate Web', en: 'Generate Web' },
  wizard_store_name_label: { id: 'Nama Toko Online', en: 'Online Store Name' },
  wizard_store_name_placeholder: { id: 'Contoh: Dapur Nusantara, Batik Sekar, Toko Kopi Senja', en: 'e.g. Nusantara Kitchen, Sekar Batik, Sunset Coffee' },
  wizard_store_slug_label: { id: 'Alamat Web Toko (Domain Slug)', en: 'Store Web Address (Domain Slug)' },
  wizard_store_slug_hint: { id: 'Tautan ini yang akan dibagikan ke pembeli di WhatsApp & media sosial.', en: 'This link will be shared with buyers on WhatsApp & social media.' },
  wizard_business_category_label: { id: 'Kategori Usaha', en: 'Business Category' },
  wizard_store_tagline_label: { id: 'Slogan / Tagline Toko', en: 'Store Slogan / Tagline' },
  wizard_store_tagline_placeholder: { id: 'Slogan atau deskripsi singkat...', en: 'Slogan or short description...' },
  wizard_store_wa_label: { id: 'Nomor WhatsApp Toko', en: 'Store WhatsApp Number' },
  wizard_store_wa_placeholder: { id: '081234567890', en: '081234567890' },
  wizard_btn_cancel: { id: 'Batal', en: 'Cancel' },
  wizard_btn_next_template: { id: 'Lanjut Pilih Template', en: 'Continue to Choose Template' },
  wizard_btn_back_info: { id: 'Kembali ke Info Toko', en: 'Back to Store Info' },
  wizard_btn_generate_now: { id: 'Generate Web Toko Sekarang', en: 'Generate Store Web Now' },
  wizard_btn_enter_editor: { id: 'Masuk ke Editor Layout Toko', en: 'Enter Store Layout Editor' },
  wizard_template_options_title: { id: 'Pilihan Template Siap Pakai', en: 'Ready-to-Use Templates' },
  wizard_template_options_subtitle: { id: 'Setiap template sudah dilengkapi susunan section, banner tematik, dan tombol pesan instan.', en: 'Every template is equipped with section layouts, thematic banners, and instant order buttons.' },
  wizard_template_count: { id: 'Template', en: 'Templates' },
  wizard_template_selected: { id: 'Terpilih ✓', en: 'Selected ✓' },
  wizard_template_select: { id: 'Pilih Template', en: 'Choose Template' },
  wizard_default_sections: { id: 'Section Bawaan', en: 'Built-in Sections' },
  wizard_gen_success_title: { id: '🎉 Website Toko Berhasil Dibuat!', en: '🎉 Store Website Successfully Created!' },
  wizard_gen_progress_title: { id: 'Sedang Membuat Website Toko Anda...', en: 'Creating Your Store Website...' },
  wizard_gen_process_label: { id: 'Proses Pembuatan', en: 'Generation Progress' },
  wizard_stage_1: { id: 'Membangun struktur layout responsif (Mobile & Desktop)', en: 'Building responsive layout structure (Mobile & Desktop)' },
  wizard_stage_2: { id: 'Menerapkan warna aksen & banner cover', en: 'Applying accent colors & banner cover' },
  wizard_stage_3: { id: 'Menyinkronkan katalog produk & pembayaran otomatis Kroomoney', en: 'Syncing product catalog & automated Kroomoney payments' },
  wizard_stage_4: { id: 'Website toko aktif dan siap diatur di Editor Layout', en: 'Store website is active and ready to customize in Layout Editor' },
  wizard_name_required_alert: { id: 'Mohon isi nama toko Anda terlebih dahulu.', en: 'Please enter your store name first.' },
  cat_crafts_kriya: { id: 'Kriya & Kerajinan', en: 'Crafts & Handmade' },
  cat_beauty_skincare: { id: 'Kecantikan & Skincare', en: 'Beauty & Skincare' },
  cat_agriculture_groceries: { id: 'Pertanian & Sembako', en: 'Agriculture & Groceries' },
  cat_services_consulting: { id: 'Jasa & Konsultasi', en: 'Services & Consulting' },

  // Layout Editor
  fullscreen: { id: 'Layar Penuh', en: 'Fullscreen' },
  exit_fullscreen: { id: 'Keluar Layar Penuh', en: 'Exit Fullscreen' },
  preview: { id: 'Pratinjau', en: 'Preview' },
  save: { id: 'Simpan', en: 'Save' },
  undo: { id: 'Urungkan', en: 'Undo' },
  redo: { id: 'Ulangi', en: 'Redo' },
  mode_desktop: { id: 'Desktop', en: 'Desktop' },
  mode_tablet: { id: 'Tablet', en: 'Tablet' },
  mode_mobile: { id: 'Ponsel', en: 'Mobile' },
  back_to_dashboard: { id: 'Kembali ke Beranda', en: 'Back to Dashboard' },
  sections_heading: { id: 'Halaman Utama', en: 'Homepage' },
  add_section: { id: 'Tambah Section', en: 'Add Section' },
  theme_settings: { id: 'Tema Toko', en: 'Store Theme' },
  accent_color: { id: 'Warna Aksen', en: 'Accent Color' },
  content_tab: { id: 'Konten', en: 'Content' },
  style_tab: { id: 'Tampilan', en: 'Style' },
  live_preview: { id: 'Live Pratinjau', en: 'Live Preview' },
  templates_available: { id: 'Template Tersedia', en: 'Templates Available' },
  search_template_placeholder: { id: 'Cari template berdasarkan nama, kategori, atau gaya desain...', en: 'Search templates by name, category, or design style...' },
  btn_view_demo: { id: 'Lihat Demo', en: 'View Demo' },
  btn_use_template: { id: 'Gunakan', en: 'Use Template' },
  btn_preview: { id: 'Pratinjau', en: 'Preview' },
  badge_free: { id: 'Gratis', en: 'Free' },
  by_microcms: { id: 'oleh MicroCMS', en: 'by MicroCMS' },
  sections_count: { id: 'Seksi', en: 'Sections' },
  no_templates_found: { id: 'Tidak ada template ditemukan', en: 'No templates found' },
  try_different_search: { id: 'Coba ubah kata kunci pencarian atau filter kategori.', en: 'Try changing search keywords or category filter.' },
  payment_methods_title: { id: 'Pilihan Metode Pembayaran', en: 'Payment Methods' },
  payment_active_count: { id: 'metode pembayaran aktif di etalase toko Anda', en: 'active payment methods on your storefront' },
  all_payments_active: { id: 'Semua metode pembayaran Kroomoney diaktifkan', en: 'All Kroomoney payment methods enabled' },
  all_payments_inactive: { id: 'Semua metode pembayaran Kroomoney dinonaktifkan', en: 'All Kroomoney payment methods disabled' },

  // Landing Page Navbar & Sections
  landing_nav_home: { id: 'Beranda', en: 'Home' },
  landing_nav_product: { id: 'Produk', en: 'Products' },
  landing_nav_how_it_works: { id: 'Cara Kerja', en: 'How It Works' },
  landing_nav_features: { id: 'Fitur', en: 'Features' },
  landing_nav_faq: { id: 'FAQ', en: 'FAQ' },
  landing_mobile_nav_label: { id: 'Navigasi menu', en: 'Menu navigation' },
  landing_view_demo: { id: 'Lihat Demo', en: 'View Demo' },
  landing_start_free: { id: 'Mulai Gratis', en: 'Start for Free' },
  landing_login: { id: 'Masuk Akun', en: 'Log In' },
  landing_main_nav: { id: 'Navigasi Utama', en: 'Main Navigation' },
  landing_platform_badge: { id: 'Platform Toko Online UMKM', en: 'MSME Online Store Platform' },

  // Hero Section
  hero_umkm_badge: { id: 'Solusi Toko Online UMKM', en: 'MSME Online Store Solution' },
  hero_title_p1: { id: 'Bikin Toko Online,', en: 'Build Your Online Store,' },
  hero_title_highlight: { id: 'Semudah Mengelola', en: 'As Effortless As Managing' },
  hero_title_p2: { id: 'Toko Sendiri', en: 'Your Own Shop' },
  hero_subtitle: { id: 'Kelola produk, pesanan, dan pembayaran otomatis dalam satu aplikasi.', en: 'Manage products, orders, and automated payments all in one application.' },
  hero_cta_primary: { id: 'Mulai Gratis', en: 'Start for Free' },
  hero_cta_how: { id: 'Lihat Cara Kerja', en: 'See How It Works' },
  hero_cta_demo: { id: 'Coba Demo', en: 'Try Demo' },
  hero_chip_qris: { id: 'Bayar QRIS', en: 'QRIS payments' },
  hero_chip_shipping: { id: 'Ongkir otomatis', en: 'Auto shipping rates' },
  hero_chip_tracking: { id: 'Lacak resi', en: 'Order tracking' },
  hero_trust_easy:{ id: 'Mudah digunakan', en: 'Easy to use' },
  hero_trust_hasslefree: { id: 'Tanpa ribet', en: 'No complexity' },
  hero_trust_umkm: { id: 'Siap untuk UMKM', en: 'Ready for MSMEs' },
  hero_active_stores: { id: '10.000+ Toko Aktif', en: '10,000+ Active Stores' },
  hero_setup_time: { id: 'Setup 5 Menit', en: '5-Minute Setup' },
  hero_badge_new_orders: { id: '+8 Pesanan Baru', en: '+8 New Orders' },
  hero_badge_ready_process: { id: 'Siap diproses', en: 'Ready to ship' },
  hero_badge_payment_success: { id: 'Pembayaran Berhasil', en: 'Payment Confirmed' },
  hero_badge_qris_bank: { id: 'QRIS & Bank', en: 'QRIS & Bank' },
  hero_claim_title_p1: { id: 'Daftarkan', en: 'Register' },
  hero_claim_title_highlight: { id: 'nama tokomu', en: 'your store name' },
  hero_claim_title_p2: { id: 'sekarang!', en: 'now!' },
  hero_claim_subtitle: { id: 'Dengan LapakQ, siapa pun bisa punya toko online sendiri. Ketik nama usahamu dan lihat alamat tokomu langsung jadi.', en: 'With LapakQ, anyone can own an online store. Type your business name and watch your store address come to life.' },
  hero_store_input_label: { id: 'Nama toko', en: 'Store name' },
  hero_store_input_placeholder: { id: 'Contoh: Toko Sari Jaya', en: 'e.g. Sari Jaya Store' },
  hero_store_submit: { id: 'Buat Toko', en: 'Create Store' },
  hero_store_submit_short: { id: 'Mulai', en: 'Start' },
  hero_store_hint: { id: 'Daftar gratis. Alamat tokomu nanti:', en: 'Sign up free. Your store address:' },
  hero_store_slug_example: { id: 'tokomu', en: 'yourstore' },
  hero_dash_title: { id: 'LapakQ Dashboard', en: 'LapakQ Dashboard' },
  hero_dash_status_online: { id: 'Online', en: 'Online' },
  hero_dash_tab_overview: { id: 'Ringkasan', en: 'Summary' },
  hero_dash_tab_orders: { id: 'Pesanan', en: 'Orders' },
  hero_dash_tab_products: { id: 'Produk', en: 'Products' },
  hero_dash_sales_today: { id: 'Penjualan Hari Ini', en: 'Today\'s Sales' },
  hero_dash_growth_week: { id: '↑ 24% minggu ini', en: '↑ 24% this week' },
  hero_dash_orders_in: { id: 'Pesanan Masuk', en: 'Incoming Orders' },
  hero_dash_ready_ship: { id: '3 siap kirim', en: '3 ready to ship' },
  hero_dash_active_catalog: { id: 'Katalog Aktif', en: 'Active Catalog' },
  hero_dash_low_stock_notice: { id: '3 stok menipis', en: '3 low in stock' },
  hero_dash_sales_act: { id: 'Aktivitas Penjualan', en: 'Sales Activity' },
  hero_dash_today_plus: { id: '+Rp 1.450.000 hari ini', en: '+$110 today' },
  hero_dash_paid_ship: { id: 'Lunas • Kirim', en: 'Paid • Ship' },
  hero_dash_auto_receipt: { id: 'Resi Otomatis', en: 'Auto Tracking' },
  hero_dash_need_process: { id: 'Perlu Diproses', en: 'Needs Processing' },

  // Product Showcase Section
  product_section_badge: { id: 'Manajemen Produk', en: 'Product Management' },
  product_section_title: { id: 'Kelola Produk Tanpa Ribet', en: 'Effortless Product Management' },
  product_section_desc: { id: 'Upload foto produk, tentukan harga, dan atur stok barang langsung dari HP.', en: 'Upload photos, set prices, and manage inventory right from your phone.' },
  product_bullet_1: { id: 'Upload foto produk langsung dari kamera HP', en: 'Upload photos straight from your phone camera' },
  product_bullet_2: { id: 'Atur varian warna, ukuran, dan harga promo', en: 'Set color variants, sizing, and promotional discounts' },
  product_bullet_3: { id: 'Stok otomatis berkurang saat pesanan dibayar', en: 'Inventory auto-updates immediately when orders are paid' },
  product_cta_add: { id: 'Mulai Tambah Produk', en: 'Start Adding Products' },
  product_cta_simulate: { id: 'Simulasi Produk', en: 'Simulate Product' },
  product_card_title: { id: 'Etalase siap jual dalam hitungan menit', en: 'A ready-to-sell storefront in minutes' },
  product_point_photo: { id: 'Foto produk langsung dari kamera HP', en: 'Shoot product photos straight from your phone' },
  product_point_price: { id: 'Atur harga, varian, dan stok sekali klik', en: 'Set prices, variants, and stock in one click' },
  product_point_sync: { id: 'Otomatis tampil di link toko Anda', en: 'Shows up on your store link automatically' },
  product_catalog_card_title: { id: 'Katalog Produk Anda', en: 'Your Product Catalog' },
  product_catalog_card_active: { id: 'produk aktif di etalase', en: 'active items on display' },
  product_status_available: { id: 'Tersedia', en: 'In Stock' },
  product_status_low: { id: 'Stok Menipis', en: 'Low Stock' },
  product_storefront_online: { id: 'Etalase Toko Otomatis Online', en: 'Storefront Automatically Online' },
  product_synced_link: { id: 'Tersinkronisasi ke Link Toko', en: 'Synced to Store Link' },
  product_modal_title: { id: 'Simulasi Tambah Produk', en: 'Simulate Add Product' },
  product_modal_photo: { id: 'Foto Produk', en: 'Product Photo' },
  product_modal_photo_hint: { id: 'Foto terisi otomatis dari galeri/kamera', en: 'Auto-filled from camera or gallery' },
  product_modal_name: { id: 'Nama Produk', en: 'Product Name' },
  product_modal_price: { id: 'Harga (Rp)', en: 'Price' },
  product_modal_stock: { id: 'Jumlah Stok', en: 'Stock Quantity' },
  product_modal_cancel: { id: 'Batal', en: 'Cancel' },
  product_modal_save: { id: 'Simpan Produk', en: 'Save Product' },
  product_modal_success: { id: 'Produk baru berhasil ditambahkan ke etalase!', en: 'New product successfully added to your store!' },

  // How It Works Section
  how_section_badge: { id: 'Alur Praktis', en: 'Simple Process' },
  how_section_title: { id: 'Mulai Jualan dalam 3 Langkah', en: 'Start Selling in 3 Steps' },
  how_section_desc: { id: 'Sederhana dan langsung siap pakai tanpa perlu keahlian teknis.', en: 'Simple and ready to use without needing any technical skills.' },
  how_step_1_title: { id: 'Buat Toko', en: 'Create Store' },
  how_step_1_desc: { id: 'Atur nama usaha dan nomor WhatsApp toko Anda dalam hitungan menit.', en: 'Set your business name and store WhatsApp number in minutes.' },
  how_step_1_badge: { id: 'Cukup 1 Menit', en: 'Just 1 Minute' },
  how_step_2_title: { id: 'Tambah Produk', en: 'Add Products' },
  how_step_2_desc: { id: 'Upload foto dari HP, tentukan harga, dan atur varian barang.', en: 'Upload photos from mobile, set pricing, and configure item variants.' },
  how_step_2_badge: { id: 'Langsung dari Kamera HP', en: 'Direct from Phone Camera' },
  how_step_3_title: { id: 'Terima Pesanan', en: 'Receive Orders' },
  how_step_3_desc: { id: 'Bagikan link toko, terima pembayaran otomatis lewat QRIS & Bank.', en: 'Share your store link, receive automated payments via QRIS & Banks.' },
  how_step_3_badge: { id: 'QRIS & Resi Otomatis', en: 'Instant QRIS & Tracking' },
  how_step_label: { id: 'Langkah', en: 'Step' },
  how_cta_register: { id: 'Buat Toko Sekarang — Gratis', en: 'Create Store Now — Free' },
  how_preview_instant: { id: 'Aktif Instan', en: 'Active Instantly' },
  how_preview_biz_name: { id: 'Nama Usaha Anda', en: 'Your Business Name' },
  how_preview_store_link: { id: 'Tautan Toko Online', en: 'Online Store Link' },
  how_preview_store_wa: { id: 'Nomor WhatsApp Usaha', en: 'Business WhatsApp Number' },
  how_preview_wa_note: { id: 'Aktif untuk notifikasi pesanan', en: 'Active for order alerts' },
  how_preview_dns_note: { id: 'Domain & server langsung aktif tanpa perlu setting DNS atau hosting', en: 'Domain & hosting are ready instantly without manual DNS setup' },
  how_preview_shipping_calc: { id: 'Otomatis hitung ongkir kurir berdasarkan berat (gram)', en: 'Automatic courier shipping calculation by weight (grams)' },
  how_preview_multi_img: { id: 'Bisa tambah foto detail produk hingga 5 gambar', en: 'Upload up to 5 detailed product gallery images' },
  how_preview_qris_paid: { id: 'Pembayaran QRIS Berhasil', en: 'QRIS Payment Verified' },
  how_preview_wa_alert: { id: 'Notifikasi order otomatis terkirim ke WhatsApp Anda & pembeli', en: 'Automated order notifications sent to you and your customer via WhatsApp' },
  how_footer_ready: { id: 'Toko siap dalam 5 menit', en: 'Store ready in 5 minutes' },

  // Features Section
  features_section_badge: { id: 'Fitur Lengkap', en: 'Full Features' },
  features_section_title: { id: 'Semua yang Dibutuhkan untuk Jualan', en: 'Everything You Need to Sell Online' },
  features_section_desc: { id: 'Satu dashboard terpadu untuk mengelola seluruh operasional toko.', en: 'One unified dashboard to run your entire online store operations.' },
  features_tab_products: { id: 'Produk', en: 'Products' },
  features_tab_products_sub: { id: 'Atur harga dan stok dengan mudah.', en: 'Manage prices and stock effortlessly.' },
  features_tab_products_badge: { id: 'Katalog Cepat', en: 'Fast Catalog' },
  features_tab_orders: { id: 'Pesanan', en: 'Orders' },
  features_tab_orders_sub: { id: 'Proses order dan cetak resi otomatis.', en: 'Process orders & print auto shipping labels.' },
  features_tab_orders_badge: { id: 'Auto Resi', en: 'Auto Tracking' },
  features_tab_payments: { id: 'Pembayaran', en: 'Payments' },
  features_tab_payments_sub: { id: 'Terima QRIS dan transfer bank langsung.', en: 'Accept QRIS & direct bank transfers.' },
  features_tab_payments_badge: { id: 'QRIS & Bank', en: 'QRIS & Bank' },
  features_tab_store: { id: 'Toko Online', en: 'Online Store' },
  features_tab_store_sub: { id: 'Etalase toko modern siap disebar ke WhatsApp.', en: 'Modern storefront ready to share on WhatsApp.' },
  features_tab_store_badge: { id: 'Link Bio Siap', en: 'Bio Link Ready' },
  features_sync_realtime: { id: 'Sinkron Real-time', en: 'Real-time Sync' },
  features_top_seller: { id: 'Produk Terlaris', en: 'Best Selling Item' },
  features_stock_warning: { id: 'Peringatan Stok', en: 'Stock Warning' },
  features_sold_count: { id: 'terjual minggu ini', en: 'sold this week' },
  features_restock_soon: { id: 'Segera restok', en: 'Restock soon' },
  features_print_label: { id: 'Cetak Label Alamat 1-Klik', en: '1-Click Address Label Print' },
  features_whatsapp_tracking: { id: 'Auto Kirim Resi ke WhatsApp', en: 'Auto-Send Tracking to WhatsApp' },
  features_payout_anytime: { id: 'Tarik Kapan Saja ke Rekening Bank', en: 'Withdraw Anytime to Local Bank Account' },
  features_payout_label: { id: 'Pencairan Dana Dompet:', en: 'Wallet Balance Payout:' },
  features_mobile_optimized: { id: 'Tampilan ringan dan cepat dibuka dari browser smartphone pembeli tanpa install aplikasi', en: 'Fast, lightweight mobile storefront without requiring customer app installs' },
  features_no_monthly_fee: { id: 'Gratis Tanpa Biaya Langganan Bulanan', en: 'Free with No Monthly Subscription Fees' },

  // FAQ Section
  faq_section_badge: { id: 'Tanya Jawab', en: 'Q & A' },
  faq_section_title: { id: 'Pertanyaan Umum', en: 'Frequently Asked Questions' },
  faq_section_desc: { id: 'Jawaban untuk hal-hal yang sering ditanyakan seputar LapakQ.', en: 'Clear answers to common questions about LapakQ.' },
  faq_need_more_help: { id: 'Butuh bantuan lebih lanjut?', en: 'Need further assistance?' },
  faq_contact_cs: { id: 'Hubungi CS WhatsApp', en: 'Contact WhatsApp Support' },
  faq_q1: { id: 'Apakah saya perlu keahlian teknis atau bisa coding?', en: 'Do I need coding skills or technical background?' },
  faq_a1: { id: 'Tidak sama sekali. LapakQ dirancang sangat sederhana sehingga siapa pun bisa membuat katalog produk dan melayani pesanan langsung lewat layar smartphone tanpa pengetahuan teknis.', en: 'Not at all. LapakQ is built simply so anyone can create a product catalog and process incoming orders straight from their smartphone.' },
  faq_q2: { id: 'Berapa lama proses pembuatan toko online?', en: 'How long does it take to create an online store?' },
  faq_a2: { id: 'Kurang dari 5 menit. Cukup daftarkan nama usaha Anda, masukkan foto produk pertama, dan tautan toko online (toko-anda.lapakq.com) langsung aktif dan siap disebarkan ke WhatsApp atau media sosial.', en: 'Less than 5 minutes. Simply register your store name, add your first product photo, and your store link is instantly live and ready to share.' },
  faq_q3: { id: 'Bagaimana cara pembeli membayar pesanan?', en: 'How do customers pay for orders?' },
  faq_a3: { id: 'Tersedia pembayaran otomatis menggunakan QRIS Instan (bisa di-scan dari GoPay, OVO, Dana, ShopeePay, serta seluruh mobile banking) dan Transfer Virtual Account Bank resmi.', en: 'Automatic payment methods include instant QRIS (scannable from GoPay, OVO, Dana, ShopeePay, and all banking apps) as well as bank Virtual Accounts.' },
  faq_q4: { id: 'Apakah uang dan saldo hasil jualan saya aman?', en: 'Is my store revenue and wallet balance safe?' },
  faq_a4: { id: 'Sangat aman. Seluruh dana transaksi diproses melalui jalur perbankan terverifikasi dan saldo dompet dapat ditarik langsung ke rekening bank lokal Anda kapan saja tanpa potongan tersembunyi.', en: 'Completely safe. All transaction funds are processed through verified banking channels and can be withdrawn to your bank account anytime without hidden deductions.' },
  faq_q5: { id: 'Bisakah toko saya memakai domain sendiri?', en: 'Can my store use its own domain?' },
  faq_a5: { id: 'Bisa. Setiap toko langsung mendapat alamat namatoko.lapakq.com, dan Anda dapat menghubungkan domain milik sendiri dari menu pengaturan toko kapan saja.', en: 'Yes. Every store gets a storename.lapakq.com address right away, and you can connect your own domain from the store settings at any time.' },
  faq_q6: { id: 'Apakah toko bisa dikelola sepenuhnya dari HP?', en: 'Can I run my store entirely from my phone?' },
  faq_a6: { id: 'Ya. Dashboard LapakQ ringan dan responsif, jadi menambah produk, memproses pesanan, hingga mengatur tampilan toko bisa dilakukan dari browser HP tanpa install aplikasi.', en: 'Yes. The LapakQ dashboard is light and responsive, so adding products, processing orders, and styling your store all work from your phone browser with no app to install.' },
  faq_help_title: { id: 'Masih bingung harus mulai dari mana?', en: 'Not sure where to start?' },
  faq_help_desc: { id: 'Lihat alur singkat membuat toko sampai menerima pesanan pertama.', en: 'See the quick flow from creating a store to your first order.' },

  // Final CTA Section
  cta_badge: { id: 'Daftar Gratis', en: 'Free Registration' },
  cta_title: { id: 'Mulai Buka Toko Online Anda Sekarang', en: 'Launch Your Online Store Today' },
  cta_desc: { id: 'Jualan online praktis dan siap digunakan dalam hitungan menit.', en: 'Practical online selling, ready to launch in minutes.' },
  cta_button_primary: { id: 'Buka Toko Gratis', en: 'Open Store Free' },
  cta_button_whatsapp: { id: 'Konsultasi WhatsApp', en: 'WhatsApp Consultation' },
  cta_trust_1: { id: 'Tanpa biaya awal', en: 'No upfront cost' },
  cta_trust_2: { id: 'Siap terima order', en: 'Ready for orders' },
  cta_trust_3: { id: 'Panduan UMKM', en: 'MSME guidance' },
  cta_card_your_store: { id: 'Toko Anda', en: 'Your Store' },
  cta_card_active_badge: { id: 'Toko Online Aktif', en: 'Store Online & Active' },
  cta_card_payment_ready: { id: 'QRIS & Bank Siap', en: 'QRIS & Banks Ready' },

  // Footer Section
  footer_brand_desc: { id: 'Kelola produk, pesanan, dan pembayaran tanpa ribet.', en: 'Manage products, orders, and payments without the hassle.' },
  footer_col_menu: { id: 'Menu', en: 'Menu' },
  footer_col_contact: { id: 'Kontak', en: 'Contact' },
  footer_contact_desc: { id: 'Ada pertanyaan? Kirim email ke kami.', en: 'Questions? Send us an email.' },
  footer_email_subject: { id: 'Bantuan LapakQ', en: 'LapakQ Support' },
  footer_back_to_top: { id: 'Kembali ke atas halaman LapakQ', en: 'Back to top of LapakQ page' },
  footer_copyright: { id: '© 2026 LapakQ. Dibuat untuk UMKM Indonesia.', en: '© 2026 LapakQ. Crafted for Entrepreneurs.' },

  // Demo Modal & Preview
  demo_modal_title: { id: 'Demo Interaktif LapakQ', en: 'LapakQ Interactive Demo' },
  demo_modal_subtitle: { id: 'Jelajahi fitur dashboard toko online dalam mode uji coba', en: 'Explore online store dashboard features in trial mode' },
  demo_modal_launch_btn: { id: 'Masuk ke Live Demo Dashboard', en: 'Enter Live Dashboard Demo' },
  demo_modal_register_btn: { id: 'Daftar Akun Toko Baru', en: 'Register New Store Account' },

  // Authentication (Login / Register / Forgot Password)
  auth_login_title: { id: 'Masuk ke Akun Toko', en: 'Log In to Store Account' },
  auth_login_subtitle: { id: 'Kelola toko online dan pesanan Anda', en: 'Manage your online store and orders' },
  auth_email_label: { id: 'Alamat Email', en: 'Email Address' },
  auth_password_label: { id: 'Kata Sandi', en: 'Password' },
  auth_forgot_password: { id: 'Lupa Kata Sandi?', en: 'Forgot Password?' },
  auth_login_button: { id: 'Masuk', en: 'Log In' },
  auth_logging_in: { id: 'Sedang Masuk...', en: 'Logging in...' },
  auth_login_success: { id: 'Berhasil Masuk', en: 'Logged In Successfully' },
  auth_login_google: { id: 'Masuk dengan Google', en: 'Sign in with Google' },
  auth_dont_have_account: { id: 'Belum punya akun?', en: 'Don\'t have an account?' },
  auth_signup_now: { id: 'Daftar sekarang', en: 'Register now' },
  auth_back_to_home: { id: 'Kembali ke Beranda', en: 'Back to Home' },
  auth_back_to_login: { id: 'Kembali Masuk', en: 'Back to Login' },

  auth_register_title: { id: 'Buat Akun Toko Baru', en: 'Create New Store Account' },
  auth_register_subtitle: { id: 'Mulai jualan online profesional dalam 3 menit', en: 'Start selling online professionally in 3 minutes' },
  auth_store_name_label: { id: 'Nama Toko (Opsional)', en: 'Store Name (Optional)' },
  auth_fullname_label: { id: 'Nama Lengkap Anda', en: 'Your Full Name' },
  auth_register_button: { id: 'Daftar dengan Google', en: 'Register with Google' },
  auth_quick_register: { id: 'Daftar Langsung', en: 'Instant Register' },
  auth_already_have_account: { id: 'Sudah punya akun?', en: 'Already have an account?' },
  auth_reset_password_title: { id: 'Atur Ulang Kata Sandi', en: 'Reset Password' },
  auth_reset_password_desc: { id: 'Masukkan email Anda untuk menerima tautan pemulihan kata sandi.', en: 'Enter your email to receive a password reset recovery link.' },
  auth_send_reset_link: { id: 'Kirim Tautan Pemulihan', en: 'Send Recovery Link' },
  auth_reset_sent_title: { id: 'Tautan Berhasil Dikirim', en: 'Link Sent Successfully' },
  auth_reset_sent_desc: { id: 'Tautan atur ulang kata sandi telah dikirim ke email Anda.', en: 'The password reset link has been sent to your email.' },

  // Shipping & Logistics Page
  shipping_subtitle: {
    id: 'Kelola cabang gudang asal pengiriman (origin) dan konfigurasi kurir ekspedisi otomatis (Biteship).',
    en: 'Manage origin dispatch warehouses/branches and automated courier logistics settings (Biteship).'
  },
  shipping_locked_title: {
    id: 'Integrasi Ekspedisi Otomatis Terkunci (Paket Free)',
    en: 'Automated Courier Logistics Locked (Free Plan)',
  },
  hosting_plan_required: {
    id: 'Perlu Paket Hosting',
    en: 'Hosting Plan Required',
  },
  shipping_locked_desc: {
    id: 'Kalkulasi ongkos kirim otomatis & integrasi kurir (JNE, J&T, SiCepat, Anteraja, GoSend via Biteship) memerlukan paket hosting server aktif (Personal Rp 350.000/thn atau Community UMKM Rp 1.000.000/thn).',
    en: 'Automated shipping calculations & courier integrations (JNE, J&T, SiCepat, Anteraja, GoSend via Biteship) require an active hosting plan (Personal Rp 350k/year or Community MSME Rp 1M/year).',
  },
  shipping_locked_notif: {
    id: 'Fitur integrasi ekspedisi terkunci pada Paket Free. Silakan upgrade ke paket hosting berbayar.',
    en: 'Courier integration features are locked on the Free Plan. Please upgrade to a paid hosting plan.',
  },
  upgrade_hosting_plan_btn: {
    id: 'Upgrade Paket Hosting',
    en: 'Upgrade Hosting Plan',
  },
  shipping_of: { id: 'dari', en: 'of' },
  shipping_active_badge: { id: 'Ekspedisi Aktif', en: 'Active Couriers' },
  tab_branches: { id: 'Cabang & Gudang Asal', en: 'Branches & Origin Warehouses' },
  tab_branches_short: { id: 'Cabang Gudang', en: 'Branches' },
  tab_couriers: { id: 'Pilihan Kurir & Ekspedisi', en: 'Courier & Carrier Options' },
  tab_couriers_short: { id: 'Kurir & Ekspedisi', en: 'Couriers' },
  calc_biteship_title: { id: 'Kalkulasi Ongkir & Biteship Aggregator', en: 'Shipping Rate Calculation & Biteship Aggregator' },
  calc_biteship_desc: {
    id: 'Ekspedisi yang aktif akan langsung muncul saat pembeli melakukan checkout di etalase toko. Ongkos kirim dihitung akurat berdasarkan lokasi cabang gudang asal dan kode pos tujuan.',
    en: 'Active couriers will appear directly during buyer checkout. Shipping fees are accurately computed based on origin branch warehouse location and destination postal code.'
  },
  available_couriers_heading: { id: 'Pilihan Ekspedisi & Kurir Logistik', en: 'Available Shipping Carriers & Logistics' },
  couriers_active_count: { id: 'aktif', en: 'active' },

  // Branch & Origin Warehouse Management
  branch_management_title: { id: 'Manajemen Cabang & Gudang Asal', en: 'Branch & Origin Warehouse Management' },
  branch_management_desc: {
    id: 'Lokasi cabang/gudang digunakan oleh kurir (Biteship) sebagai titik penjemputan (origin) dan dasar kalkulasi ongkir.',
    en: 'Warehouse branch locations are used by couriers (Biteship) as pickup origins and the baseline for shipping fee calculations.'
  },
  branch_add_button: { id: 'Tambah Cabang / Gudang', en: 'Add Branch / Warehouse' },
  branch_search_placeholder: {
    id: 'Cari nama gudang, kota, nama PIC, atau kode pos...',
    en: 'Search warehouse name, city, PIC name, or postal code...'
  },
  branch_count_label: { id: 'Cabang', en: 'Branches' },
  branch_loading: { id: 'Memuat data cabang gudang...', en: 'Loading branch warehouse data...' },
  branch_empty_title: { id: 'Tidak ada cabang yang cocok dengan pencarian', en: 'No branches match your search' },
  branch_empty_desc: {
    id: 'Tambahkan cabang baru untuk mengaktifkan titik penjemputan logistik.',
    en: 'Add a new branch to activate logistics pickup points.'
  },
  branch_default_badge: { id: 'Cabang Utama', en: 'Primary Branch' },
  branch_active: { id: 'Aktif', en: 'Active' },
  branch_inactive: { id: 'Nonaktif', en: 'Inactive' },
  branch_pic_label: { id: 'PIC', en: 'PIC' },
  branch_postal_code: { id: 'Kode Pos', en: 'Postal Code' },
  branch_set_default: { id: 'Jadikan Utama', en: 'Set as Primary' },
  branch_main_origin: { id: 'Gudang Utama', en: 'Primary Origin' },
  branch_deactivate: { id: 'Nonaktifkan', en: 'Deactivate' },
  branch_activate: { id: 'Aktifkan', en: 'Activate' },
  branch_edit: { id: 'Ubah Cabang', en: 'Edit Branch' },
  branch_delete: { id: 'Hapus Cabang', en: 'Delete Branch' },
  branch_modal_add_title: { id: 'Tambah Cabang / Gudang Asal', en: 'Add Origin Branch / Warehouse' },
  branch_modal_edit_title: { id: 'Edit Cabang / Gudang', en: 'Edit Branch / Warehouse' },
  branch_form_name: { id: 'Nama Cabang', en: 'Branch Name' },
  branch_form_name_placeholder: {
    id: 'Contoh: Gudang Bandung',
    en: 'Example: Bandung Warehouse'
  },
  branch_form_pic: { id: 'Nama PIC', en: 'PIC Name' },
  branch_form_pic_placeholder: { id: 'Penanggung jawab', en: 'Person in charge' },
  branch_form_phone: { id: 'No. HP PIC', en: 'PIC Phone' },
  branch_form_phone_placeholder: { id: '0812xxxxxxxx', en: '0812xxxxxxxx' },
  branch_form_address: { id: 'Alamat', en: 'Address' },
  branch_form_address_placeholder: {
    id: 'Jalan, nomor, RT/RW',
    en: 'Street, number, area'
  },
  branch_form_subdistrict: { id: 'Kecamatan', en: 'Subdistrict' },
  branch_form_city: { id: 'Kota / Kab', en: 'City / Regency' },
  branch_form_postal_code: { id: 'Kode Pos', en: 'Postal Code' },
  branch_form_province: { id: 'Provinsi', en: 'Province' },
  branch_form_default_checkbox: { id: 'Cabang utama', en: 'Primary branch' },
  branch_form_default_hint: {
    id: 'Asal pengiriman default saat checkout',
    en: 'Default shipping origin at checkout'
  },
  branch_form_active_checkbox: { id: 'Aktif', en: 'Active' },
  branch_form_active_hint: {
    id: 'Bisa dipakai untuk pengiriman & pickup',
    en: 'Available for shipping & pickup'
  },
  branch_form_cancel: { id: 'Batal', en: 'Cancel' },
  branch_form_saving: { id: 'Menyimpan...', en: 'Saving...' },
  branch_form_submit_add: { id: 'Simpan Cabang', en: 'Save Branch' },
  branch_form_submit_edit: { id: 'Perbarui Cabang', en: 'Update Branch' },
  branch_delete_confirm: {
    id: 'Apakah Anda yakin ingin menghapus cabang "{name}"?',
    en: 'Are you sure you want to delete branch "{name}"?'
  },
  branch_deleted_success: {
    id: 'Cabang "{name}" berhasil dihapus.',
    en: 'Branch "{name}" was successfully deleted.'
  },
  branch_delete_error: { id: 'Gagal menghapus cabang', en: 'Failed to delete branch' },
  branch_status_updated: { id: 'Status cabang berhasil diperbarui.', en: 'Branch status successfully updated.' },
  branch_status_error: { id: 'Gagal mengubah status cabang', en: 'Failed to change branch status' },
  branch_default_updated: { id: '"{name}" sekarang menjadi cabang utama.', en: '"{name}" is now the primary branch.' },
  branch_default_error: { id: 'Gagal mengatur cabang utama', en: 'Failed to set primary branch' },
  branch_created_success: { id: 'Cabang baru berhasil ditambahkan.', en: 'New branch successfully added.' },
  branch_updated_success: { id: 'Data cabang berhasil diperbarui.', en: 'Branch details successfully updated.' },
  branch_postal_required: { id: 'Kode pos harus 5 digit angka.', en: 'Postal code must be a 5-digit number.' },

  // Courier Card Integrations
  courier_badge_popular: { id: 'Populer', en: 'Popular' },
  courier_badge_aggregator: { id: 'Aggregator Terpusat', en: 'Centralized Aggregator' },
  courier_badge_master_api: { id: 'Master API', en: 'Master API' },
  courier_connected_env: { id: 'Terhubung via .env', en: 'Connected via .env' },
  courier_status_active: { id: 'Aktif', en: 'Active' },
  courier_status_inactive: { id: 'Nonaktif', en: 'Inactive' },
  courier_btn_settings: { id: 'Atur', en: 'Configure' },
  courier_title_settings: { id: 'Atur Preferensi Layanan', en: 'Configure Service Preferences' },
  courier_title_api_settings: { id: 'Atur Kunci API', en: 'Configure API Keys' },
  btn_save_settings: { id: 'Simpan Pengaturan', en: 'Save Settings' },

  // General Actions
  actions_save: { id: 'Simpan', en: 'Save' },
  actions_cancel: { id: 'Batal', en: 'Cancel' },
  actions_edit: { id: 'Ubah', en: 'Edit' },
  actions_delete: { id: 'Hapus', en: 'Delete' },
  actions_close: { id: 'Tutup', en: 'Close' },
  actions_search: { id: 'Cari', en: 'Search' },
  actions_filter: { id: 'Filter', en: 'Filter' },
  actions_back: { id: 'Kembali', en: 'Back' },
  actions_copied: { id: 'Tersalin!', en: 'Copied!' },
  actions_copy: { id: 'Salin', en: 'Copy' },
  actions_loading: { id: 'Memuat...', en: 'Loading...' },
  actions_view: { id: 'Lihat', en: 'View' },
  actions_open_store: { id: 'Buka Toko', en: 'Open Store' },

  // Bottom Navigation (Mobile)
  bottomnav_more: { id: 'Lainnya', en: 'More' },
  bottomnav_store_design: { id: 'Desain & Layout Toko', en: 'Store Design & Layout' },
  bottomnav_store_design_desc: { id: 'Atur banner, hero, & tampilan toko', en: 'Customize banners, hero & store appearance' },
  bottomnav_payment_methods: { id: 'Metode Pembayaran', en: 'Payment Methods' },
  bottomnav_payment_methods_desc: { id: 'Kelola QRIS, VA, dan rekening pencairan', en: 'Manage QRIS, VA, and payout accounts' },
  bottomnav_store_settings: { id: 'Pengaturan Toko', en: 'Store Settings' },
  bottomnav_community_desc: { id: 'Keanggotaan & permintaan gabung', en: 'Membership & join requests' },
  bottomnav_tickets_desc: { id: 'Ajukan & pantau tiket', en: 'Submit & track tickets' },
  bottomnav_vouchers_desc: { id: 'Kode diskon untuk checkout', en: 'Discount codes for checkout' },
  bottomnav_messages_desc: { id: 'Pesan dari halaman Hubungi Kami', en: 'Messages from your Contact page' },
  bottomnav_store_settings_desc: { id: 'Nama toko, logo, kontak WA, & profil', en: 'Store name, logo, WhatsApp, & profile' },

  // Domain Management Page
  domain_page_title: { id: 'Domain Toko', en: 'Store Domain' },
  domain_page_subtitle: { id: 'Atur alamat web toko online Anda agar profesional dan mudah diingat pelanggan', en: 'Configure your online store web address for a professional and memorable customer experience' },
  domain_type_random: { id: 'Subdomain Acak', en: 'Random Subdomain' },
  domain_type_random_desc: { id: 'Gratis selamanya dari sistem LapakQ', en: 'Free forever from LapakQ system' },
  domain_type_custom: { id: 'Custom Domain', en: 'Custom Domain' },
  domain_type_custom_desc: { id: 'Gunakan nama domain brand sendiri (.com, .id, dll)', en: 'Use your own custom brand domain (.com, .id, etc.)' },
  domain_available: { id: 'Tersedia', en: 'Available' },
  domain_available_ready: { id: 'Tersedia & Siap Pakai', en: 'Available & Ready to Use' },
  domain_locked_free: { id: 'Terkunci (Paket Free)', en: 'Locked (Free Plan)' },
  domain_unlock_btn: { id: 'Buka Kunci Domain', en: 'Unlock Domain' },
  domain_btn_use: { id: 'Gunakan Domain', en: 'Use Domain' },
  domain_saving: { id: 'Menyimpan...', en: 'Saving...' },
  domain_copy_link: { id: 'Salin tautan', en: 'Copy link' },
  domain_open_store: { id: 'Buka toko', en: 'Open store' },
  domain_custom_title: { id: 'Cari & Beli Domain Kustom Baru', en: 'Search & Buy New Custom Domain' },
  domain_custom_subtitle: { id: 'Beli langsung dari sistem tanpa ribet atur DNS sendiri. Otomatis terhubung dan aktif SSL!', en: 'Buy directly from the system without complex DNS setup. Auto-connects with free SSL!' },
  domain_input_label: { id: 'Nama Domain yang Diinginkan', en: 'Desired Domain Name' },
  domain_input_placeholder: { id: 'nama-brand-kamu', en: 'your-brand-name' },
  domain_btn_check: { id: 'Cek Ketersediaan', en: 'Check Availability' },
  domain_btn_checking: { id: 'Memeriksa...', en: 'Checking...' },
  domain_dns_setup_title: { id: 'Panduan Pengaturan DNS Manual', en: 'Manual DNS Configuration Guide' },
  domain_dns_setup_desc: { id: 'Jika Anda sudah memiliki domain sendiri dari registrar luar, arahkan DNS records berikut ke server LapakQ:', en: 'If you already own a domain from an external registrar, point the following DNS records to LapakQ:' },
  domain_col_type: { id: 'Tipe Record', en: 'Record Type' },
  domain_col_host: { id: 'Nama Host', en: 'Host Name' },
  domain_col_target: { id: 'Nilai Target', en: 'Target Value' },
  domain_col_status: { id: 'Status Propagasi', en: 'Propagation Status' },
  domain_status_connected: { id: 'Terhubung & Aktif', en: 'Connected & Active' },
  domain_status_verifying: { id: 'Menunggu Propagasi DNS', en: 'Pending DNS Propagation' },
  domain_status_pending: { id: 'Menunggu Pembayaran', en: 'Awaiting Payment' },
  domain_premium_required: { id: 'Fitur Custom Domain Membutuhkan Paket Langganan', en: 'Custom Domain Feature Requires an Active Paid Plan' },
  domain_upgrade_hint: { id: 'Upgrade ke paket Starter atau Pro untuk mengaktifkan custom domain nama toko Anda.', en: 'Upgrade to Starter or Pro plan to activate your custom store domain.' },
  domain_upgrade_cta: { id: 'Lihat Paket Langganan', en: 'View Subscription Plans' },
  domain_toast_random_success: { id: 'Subdomain berhasil diatur dan aktif!', en: 'Subdomain successfully configured and active!' },
  domain_toast_copy_success: { id: 'Tautan domain berhasil disalin ke clipboard!', en: 'Domain link successfully copied to clipboard!' },

  // Order Details & Timeline Modals
  order_detail_title: { id: 'Rincian Pesanan', en: 'Order Details' },
  order_timeline_title: { id: 'Lacak Status Pesanan', en: 'Track Order Status' },
  order_btn_process_shipping: { id: 'Proses Kirim Resi', en: 'Process Shipping Tracking' },
  order_btn_print_receipt: { id: 'Cetak Struk / Resi', en: 'Print Receipt / Label' },
  order_btn_mark_completed: { id: 'Tandai Pesanan Selesai', en: 'Mark Order as Completed' },
  order_customer_info: { id: 'Informasi Pembeli', en: 'Customer Information' },
  order_shipping_address: { id: 'Alamat Pengiriman', en: 'Shipping Address' },
  order_items_title: { id: 'Daftar Produk Pesanan', en: 'Order Items List' },
  order_payment_summary: { id: 'Ringkasan Pembayaran', en: 'Payment Summary' },
  order_resi_copied: { id: 'Nomor resi pengiriman berhasil disalin!', en: 'Tracking number successfully copied!' },
  order_open_tracking: { id: 'Lacak Paket Online', en: 'Track Package Online' },
  order_subtotal: { id: 'Subtotal Produk', en: 'Items Subtotal' },
  order_shipping_fee: { id: 'Ongkos Kirim', en: 'Shipping Fee' },
  order_platform_fee: { id: 'Biaya Layanan', en: 'Platform Fee' },
  order_total_payment: { id: 'Total Pembayaran', en: 'Total Payment' },

  // Receipt Modal
  receipt_modal_title: { id: 'Cetak Dokumen Pesanan', en: 'Print Order Document' },
  receipt_format_shipping_label: { id: 'Label Pengiriman (Thermal A6)', en: 'Shipping Label (Thermal A6)' },
  receipt_format_invoice: { id: 'Invoice Resmi (A4)', en: 'Official Invoice (A4)' },
  receipt_format_thermal: { id: 'Struk Kasir (Thermal 80mm)', en: 'Cashier Receipt (Thermal 80mm)' },
  receipt_btn_print: { id: 'Cetak Sekarang', en: 'Print Document Now' },
  receipt_thermal_hint: { id: 'Pastikan ukuran kertas printer disesuaikan dengan format yang dipilih.', en: 'Ensure printer paper size matches the selected document format.' },

  // Confirm Delete Modal
  confirm_delete_title: { id: 'Konfirmasi Hapus Data', en: 'Confirm Deletion' },
  confirm_delete_message: { id: 'Apakah Anda yakin ingin menghapus data ini? Tindakan ini tidak dapat dibatalkan.', en: 'Are you sure you want to delete this item? This action cannot be undone.' },
  confirm_delete_btn: { id: 'Ya, Hapus', en: 'Yes, Delete' },
  confirm_delete_cancel: { id: 'Batal', en: 'Cancel' },
  confirm_deleting: { id: 'Menghapus...', en: 'Deleting...' },

  // Share Store Modal
  share_store_title: { id: 'Bagikan Toko Online Anda', en: 'Share Your Online Store' },
  share_store_desc: { id: 'Salin link toko atau scan QR Code untuk mulai promosi ke calon pelanggan', en: 'Copy store link or scan QR Code to promote your shop to customers' },
  share_store_copy_link: { id: 'Salin Link Toko', en: 'Copy Store Link' },
  share_store_copied: { id: 'Link toko berhasil disalin!', en: 'Store link successfully copied!' },
  share_store_qr_title: { id: 'QR Code Toko', en: 'Store QR Code' },
  share_store_download_qr: { id: 'Unduh QR Code', en: 'Download QR Code' },
  share_store_open_wa: { id: 'Bagikan via WhatsApp', en: 'Share via WhatsApp' },

  // Wallet Modal
  wallet_modal_title: { id: 'Dompet Toko & Penarikan Dana', en: 'Store Wallet & Payouts' },
  wallet_balance_ready: { id: 'Saldo Toko Aktif (Siap Ditarik)', en: 'Active Store Balance (Available)' },
  wallet_min_note: { id: 'Minimal penarikan dana Rp 50.000 ke rekening bank terdaftar.', en: 'Minimum payout is Rp 50,000 to your registered bank account.' },
  wallet_request_payout: { id: 'Ajukan Penarikan Saldo', en: 'Request Balance Withdrawal' },
  wallet_history_title: { id: 'Riwayat Transaksi Dompet', en: 'Wallet Transaction History' },
  wallet_empty_history: { id: 'Belum ada riwayat transaksi dompet.', en: 'No wallet transactions yet.' },
  wallet_nominal_label: { id: 'Nominal Penarikan', en: 'Withdrawal Amount' },
  wallet_nominal_placeholder: { id: 'Contoh: 100000', en: 'Example: 100000' },
  wallet_bank_destination: { id: 'Rekening Bank Tujuan', en: 'Destination Bank Account' },
  wallet_account_holder: { id: 'Atas Nama', en: 'Account Holder' },
  wallet_btn_submit: { id: 'Kirim Pengajuan', en: 'Submit Request' },
  wallet_btn_submitting: { id: 'Memproses...', en: 'Processing...' },

  // Store Settings & Create Store Form
  settings_title_create: { id: 'Buat Toko Online', en: 'Create Online Store' },
  settings_title_manage: { id: 'Pengaturan Toko', en: 'Store Settings' },
  settings_open_in_browser: { id: 'Buka Toko di Browser', en: 'Open Store in Browser' },
  settings_section_title_create: { id: 'Isi Data Toko Anda', en: 'Fill in Your Store Details' },
  settings_section_title_info: { id: 'Informasi Toko Online', en: 'Online Store Information' },
  settings_section_subtitle: {
    id: 'Lengkapi identitas toko dan alamat lengkap operasional usaha Anda',
    en: 'Complete your store identity and operational business address',
  },
  settings_status_published: { id: 'Etalase Aktif', en: 'Active Storefront' },
  settings_status_draft: { id: 'Draf (Belum Publikasi)', en: 'Draft (Unpublished)' },
  settings_store_name: { id: 'Nama Toko UMKM', en: 'MSME Store Name' },
  settings_store_name_placeholder: { id: 'Masukkan nama toko online Anda', en: 'Enter your online store name' },
  settings_tagline: { id: 'Tagline Singkat', en: 'Short Tagline' },
  settings_tagline_placeholder: { id: 'Misal: Toko Resmi Oleh-oleh Khas Nusantara', en: 'e.g. Official Nusantara Souvenirs & Crafts' },
  settings_description: { id: 'Deskripsi Toko', en: 'Store Description' },
  settings_description_placeholder: {
    id: 'Tuliskan deskripsi singkat mengenai produk dan keunggulan toko Anda...',
    en: 'Write a short description about your products and store highlights...',
  },
  settings_whatsapp: { id: 'Nomor WhatsApp Toko', en: 'Store WhatsApp Number' },
  settings_whatsapp_placeholder: { id: 'Contoh: 081234567890', en: 'e.g. 081234567890' },
  settings_address_section_title: { id: 'Alamat Lengkap Operasional Toko', en: 'Complete Store Operational Address' },
  settings_address_cascade_hint: {
    id: 'Pilih berurutan: Provinsi ➔ Kabupaten ➔ Kecamatan ➔ Desa',
    en: 'Select sequentially: Province ➔ City/Regency ➔ District ➔ Village',
  },
  settings_province: { id: 'Provinsi', en: 'Province' },
  settings_select_province: { id: '-- Pilih Provinsi --', en: '-- Select Province --' },
  settings_regency: { id: 'Kabupaten / Kota', en: 'City / Regency' },
  settings_select_province_first: { id: '-- Pilih Provinsi Terlebih Dahulu --', en: '-- Select Province First --' },
  settings_select_regency: { id: '-- Pilih Kabupaten / Kota --', en: '-- Select City / Regency --' },
  settings_district: { id: 'Kecamatan', en: 'District' },
  settings_select_regency_first: { id: '-- Pilih Kabupaten Dahulu --', en: '-- Select Regency First --' },
  settings_select_district: { id: '-- Pilih Kecamatan --', en: '-- Select District --' },
  settings_village: { id: 'Desa / Kelurahan', en: 'Village / Subdistrict' },
  settings_select_district_first: { id: '-- Pilih Kecamatan Dahulu --', en: '-- Select District First --' },
  settings_select_village: { id: '-- Pilih Desa / Kelurahan --', en: '-- Select Village / Subdistrict --' },
  settings_postal_code: { id: 'Kode Pos', en: 'Postal Code' },
  settings_select_village_first: { id: '-- Pilih Kelurahan Terlebih Dahulu --', en: '-- Select Village First --' },
  settings_loading_postal: { id: '-- Memuat Pilihan Kode Pos... --', en: '-- Loading Postal Codes... --' },
  settings_no_postal: { id: '-- Kode Pos Tidak Tersedia --', en: '-- Postal Code Not Available --' },
  settings_select_postal: { id: '-- Pilih Kode Pos --', en: '-- Select Postal Code --' },
  settings_postal_hint: {
    id: 'Pilih kode pos dari dropdown sesuai kelurahan yang Anda tentukan.',
    en: 'Select a postal code from the dropdown based on your chosen village.',
  },
  settings_street_address: { id: 'Alamat (Nama Jalan, No. Bangunan, RT/RW)', en: 'Address (Street Name, Building No., Unit)' },
  settings_street_address_placeholder: { id: 'Contoh: Jl. Riau No. 112, RT 03/RW 02', en: 'e.g. 123 Main Street, Unit 4B' },
  settings_address_detail: { id: 'Detail Alamat (Patokan / Blok / Gedung / Unit)', en: 'Address Details (Landmark / Block / Building / Unit)' },
  settings_address_detail_placeholder: {
    id: 'Contoh: Ruko Sentra Niaga Blok B-12, Seberang Taman Fotografi',
    en: 'e.g. Commercial Plaza Block B-12, opposite City Park',
  },
  settings_btn_create: { id: 'Buat Toko Sekarang', en: 'Create Store Now' },
  settings_btn_save: { id: 'Simpan Pengaturan', en: 'Save Settings' },
  settings_created_notif: { id: '🎉 Toko berhasil dibuat!', en: '🎉 Store created successfully!' },

  // Location Picker Map
  map_picker_title: { id: 'Titik Keakuratan Lokasi Toko (Peta GPS)', en: 'Store Location Accuracy (GPS Map)' },
  map_picker_desc: {
    id: 'Bantu kurir logistik dan pembeli menemukan posisi fisik toko Anda dengan presisi',
    en: 'Help logistics couriers and buyers pinpoint your physical store location with precision',
  },
  map_picker_btn_locating: { id: 'Mencari GPS...', en: 'Detecting GPS...' },
  map_picker_btn_locked: { id: 'Titik GPS Terkunci!', en: 'GPS Point Locked!' },
  map_picker_btn_get: { id: 'Ambil Titik GPS Saya', en: 'Get My GPS Location' },
  map_picker_status_locked: { id: 'Titik Lokasi GPS Terkunci', en: 'GPS Location Locked' },
  map_picker_status_approx: { id: 'Menampilkan perkiraan lokasi toko', en: 'Displaying approximate store location' },
  map_picker_open_gmaps: { id: 'Buka di Google Maps', en: 'Open in Google Maps' },
  map_picker_err_unsupported: {
    id: 'Perangkat atau browser Anda tidak mendukung fitur deteksi lokasi GPS.',
    en: 'Your device or browser does not support GPS location detection.',
  },
  map_picker_err_failed: { id: 'Gagal mendeteksi lokasi GPS.', en: 'Failed to detect GPS location.' },
  map_picker_err_denied: {
    id: 'Izin akses lokasi ditolak. Harap izinkan akses lokasi pada browser Anda.',
    en: 'Location permission denied. Please allow location access in your browser.',
  },
  map_picker_err_unavailable: {
    id: 'Informasi lokasi perangkat saat ini tidak tersedia.',
    en: 'Current device location information is unavailable.',
  },
  map_picker_err_timeout: {
    id: 'Waktu permintaan lokasi habis. Silakan coba kembali.',
    en: 'Location request timed out. Please try again.',
  },
  map_picker_iframe_title: { id: 'Titik Lokasi Toko di Peta', en: 'Store Location on Map' },

  // Product Form Page
  product_btn_save: { id: 'Simpan Produk', en: 'Save Product' },
  product_form_photo: { id: 'Foto Produk', en: 'Product Photos' },
  product_form_main_photo: { id: 'Foto Sampul (Utama)', en: 'Cover Photo (Primary)' },
  product_form_photo_num: { id: 'Foto #', en: 'Photo #' },
  product_form_add_photo: { id: 'Tambah Foto Lain', en: 'Add More Photos' },
  product_form_select_photo: { id: 'Pilih Foto Produk', en: 'Select Product Photos' },
  product_form_browse_files: { id: 'Jelajahi File', en: 'Browse Files' },
  product_form_photo_list: { id: 'Daftar Foto Produk', en: 'Product Photos List' },
  product_form_photo_preview_hint: { id: 'Klik foto untuk pratinjau', en: 'Click photo to preview' },
  product_form_badge_primary: { id: 'Utama', en: 'Primary' },
  product_form_main_info: { id: 'Informasi Utama Produk', en: 'Main Product Information' },
  product_form_category: { id: 'Kategori Produk', en: 'Product Category' },
  product_form_new_cat_placeholder: { id: 'Tulis nama kategori baru (contoh: Boneka)...', en: 'Enter new category name (e.g. Handicraft)...' },
  product_form_custom_cat: { id: 'Kategori kustom baru', en: 'New custom category' },
  product_form_cancel_custom_cat: { id: 'Batal (Pilih dari daftar)', en: 'Cancel (Select from list)' },
  product_form_add_new_category: { id: '+ Tambah Kategori Baru...', en: '+ Add New Category...' },
  product_form_price: { id: 'Harga Produk (Rp)', en: 'Product Price (Rp)' },
  product_form_price_placeholder: { id: 'Contoh: 150.000', en: 'e.g. 150,000' },
  product_form_stock: { id: 'Jumlah Stok', en: 'Stock Quantity' },
  product_form_sku: { id: 'Kode SKU (Opsional)', en: 'SKU Code (Optional)' },
  product_form_sku_placeholder: { id: 'Contoh: SKU-001', en: 'e.g. SKU-001' },
  product_form_weight: { id: 'Berat Barang (Gram)', en: 'Item Weight (Grams)' },
  product_form_weight_placeholder: { id: 'Contoh: 250', en: 'e.g. 250' },
  product_form_description: { id: 'Deskripsi Lengkap Produk', en: 'Full Product Description' },
  product_form_desc_placeholder: {
    id: 'Jelaskan keunggulan, bahan material, ukuran detail, dan instruksi perawatan produk...',
    en: 'Explain key features, materials, size details, and product care instructions...',
  },
  actions_saving: { id: 'Menyimpan...', en: 'Saving...' },
};

interface LanguageContextType {
  language: Language;
  isEn: boolean;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: string, fallback?: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const LANGUAGE_STORAGE_KEY = 'kroomify_language_preference';

/**
 * Bahasa aktif untuk kode di luar komponen React atau di luar LanguageProvider
 * (mis. AuthContext, ErrorBoundary, service). Komponen tetap memakai useLanguage().
 */
export const isEnglishPreferred = (): boolean => {
  try {
    return localStorage.getItem(LANGUAGE_STORAGE_KEY) === 'en';
  } catch {
    return false;
  }
};

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (saved === 'id' || saved === 'en') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'id';
  });

  const isEn = language === 'en';

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  };

  const toggleLanguage = () => {
    setLanguage(language === 'id' ? 'en' : 'id');
  };

  const t = (key: string, fallback?: string): string => {
    if (translations[key] && translations[key][language]) {
      return translations[key][language];
    }
    return fallback || key;
  };

  return (
    <LanguageContext.Provider value={{ language, isEn, setLanguage, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

/**
 * Crisp SVG Vector Flags to fix Windows/cross-platform emoji rendering issues
 */
const IndonesiaFlagSvg = () => (
  <svg className="w-4 h-2.5 rounded-[2px] overflow-hidden border border-black/10 shrink-0 shadow-2xs" viewBox="0 0 24 16">
    <rect width="24" height="8" fill="#E11D48" />
    <rect y="8" width="24" height="8" fill="#FFFFFF" />
  </svg>
);

const UkFlagSvg = () => (
  <svg className="w-4 h-2.5 rounded-[2px] overflow-hidden border border-black/10 shrink-0 shadow-2xs" viewBox="0 0 60 30">
    <clipPath id="lang_uk_clip">
      <path d="M0,0 v30 h60 v-30 z"/>
    </clipPath>
    <clipPath id="lang_uk_cross">
      <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z"/>
    </clipPath>
    <g clipPath="url(#lang_uk_clip)">
      <path d="M0,0 v30 h60 v-30 z" fill="#012169"/>
      <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6"/>
      <path d="M0,0 L60,30 M60,0 L0,30" clipPath="url(#lang_uk_cross)" stroke="#C8102E" strokeWidth="4"/>
      <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10"/>
      <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6"/>
    </g>
  </svg>
);

/**
 * Reusable Language Switch Toggle Component
 */
export const LanguageSwitchButton: React.FC<{
  className?: string;
  compact?: boolean;
  variant?: 'default' | 'dark' | 'glass';
}> = ({
  className = '',
  compact = false,
  variant = 'default',
}) => {
  const { language, setLanguage } = useLanguage();

  const toggleLanguage = () => {
    setLanguage(language === 'id' ? 'en' : 'id');
  };

  if (variant === 'dark') {
    return (
      <button
        type="button"
        onClick={toggleLanguage}
        className={`inline-flex items-center gap-1.5 px-2 py-1 text-[13px] font-semibold text-white/90 hover:text-white transition-colors cursor-pointer select-none bg-transparent border-0 focus:outline-none shrink-0 ${className}`}
        title={language === 'id' ? 'Ganti ke English (EN)' : 'Switch to Bahasa Indonesia (ID)'}
        aria-label="Switch Language / Ganti Bahasa"
      >
        {language === 'id' ? <IndonesiaFlagSvg /> : <UkFlagSvg />}
        <span className="text-[12px] font-bold uppercase tracking-wide">
          {language}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      className={`inline-flex items-center gap-1.5 px-2 py-1 text-[13px] font-semibold text-[#706866] hover:text-[#66000E] transition-colors cursor-pointer select-none bg-transparent border-0 focus:outline-none shrink-0 ${className}`}
      title={language === 'id' ? 'Ganti ke English (EN)' : 'Switch to Bahasa Indonesia (ID)'}
      aria-label="Switch Language / Ganti Bahasa"
    >
      {language === 'id' ? <IndonesiaFlagSvg /> : <UkFlagSvg />}
      <span className="text-[12px] font-bold uppercase tracking-wide">
        {language}
      </span>
    </button>
  );
};
