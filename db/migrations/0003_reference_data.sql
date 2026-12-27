insert into pricing_plans (code, name, amount_inr, features) values
('preliminary','Free Preliminary Assessment',0,
 '["Property identification","Basic property overview","Available research coverage","Preliminary observations","Material known warnings"]'),
('complete','Complete Property DNA Report',999,
 '["Comprehensive property research","Developer background","Price comparison","Regulatory disclosure analysis","Hidden cost estimation","Risk assessment","Investment scenarios","Negotiation recommendations","Downloadable PDF","Report-specific follow-up questions"]');

insert into score_categories (scheme, category, weight) values
('default','developer',15),('default','legal',20),('default','price',20),('default','location',15),
('default','construction',10),('default','investment',10),('default','liquidity',10),
('objective:rental','developer',10),('objective:rental','legal',20),('objective:rental','price',20),('objective:rental','location',10),
('objective:rental','construction',10),('objective:rental','investment',15),('objective:rental','liquidity',15),
('type:residential_plot','developer',10),('type:residential_plot','legal',35),('type:residential_plot','price',20),('type:residential_plot','location',15),
('type:residential_plot','construction',5),('type:residential_plot','investment',5),('type:residential_plot','liquidity',10),
('type:agricultural_land','developer',5),('type:agricultural_land','legal',45),('type:agricultural_land','price',20),('type:agricultural_land','location',15),
('type:agricultural_land','construction',0),('type:agricultural_land','investment',5),('type:agricultural_land','liquidity',10);

insert into research_sources (provider_key,name,category,portal_url,access_method,notes) values
('state-rera','State RERA portals','legal',null,'manual','Each state runs its own portal. Most have no public API and several use CAPTCHAs, so an analyst looks up the record.'),
('mca','Ministry of Corporate Affairs','developer','https://www.mca.gov.in','manual','Company master data. Automated use needs a licensed data vendor.'),
('land-records','State land record portals','legal',null,'manual','Portal and record name differ by state.'),
('registration-transactions','Registration transaction databases','price',null,'licensed','Registered sale prices, where the state or a licensed vendor provides them.'),
('development-authority','Development authorities','legal',null,'manual','Layout approvals and master plans.'),
('municipal','Municipal authorities','legal',null,'manual','Building plan sanction, occupancy and completion certificates.'),
('consumer-commission','Consumer commission records','developer','https://e-jagriti.gov.in','manual','Complaints are allegations until decided. Record them as such.'),
('ecourts','eCourts','legal','https://ecourts.gov.in','manual','CAPTCHA protected. Never automate around it.'),
('insolvency','IBBI and NCLT records','developer','https://ibbi.gov.in','manual','Corporate insolvency announcements and orders.'),
('environment','Environmental clearance (PARIVESH)','legal','https://parivesh.nic.in','manual','Relevant to larger projects.'),
('maps','Google Maps or Mappls','location',null,'api','Shows a map when a key is set. Distances are entered by an analyst.'),
('air-quality','CPCB environmental information','location','https://cpcb.nic.in','manual','Station readings, not locality readings. State the station distance.'),
('market-data','Licensed market data providers','price',null,'licensed','Asking price and rent comparables.'),
('developer-disclosures','Developer disclosures','developer',null,'manual','Annual reports, investor filings, project pages.'),
('customer-documents','Customer-uploaded documents','price',null,'upload','Text-based PDFs are read automatically. Scans and photos need an AI key or an analyst.'),
('cost-rules','Stamp duty, registration and GST rules','price',null,'internal','Versioned in src/lib/domain/cost-rules.ts with effective dates.'),
('customer-answers','Customer answers','legal',null,'internal','Recorded as user provided, never as verified.');
