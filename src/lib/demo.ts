import type { Company, DemoState } from "./model";
export const companies:Company[] = [
{id:"precision",name:"Precision Print Studio",role:"Printer",location:"Nairobi, Kenya",initials:"PP",description:"Commercial print, packaging and finishing for growing brands.",services:["Offset printing","Packaging","Book production"]},
{id:"regional",name:"Regional Paper Supply",role:"Supplier",location:"Nairobi, Kenya",initials:"RP",description:"Wholesale substrates and consumables for commercial printers.",services:["Paper","Kraft board","Consumables"]},
{id:"eastland",name:"Eastland Retail Group",role:"Institution",location:"Kampala, Uganda",initials:"ER",description:"Retail procurement and regional distribution.",services:["Retail procurement","Branded packaging"]},
{id:"kigali",name:"Kigali Label Works",role:"Printer",location:"Kigali, Rwanda",initials:"KL",description:"Specialist labels, flexible packaging and finishing.",services:["Labels","Digital printing","Lamination"]},
{id:"coast",name:"Coast Creative Studio",role:"Creative",location:"Mombasa, Kenya",initials:"CC",description:"Brand identity, packaging artwork and print-ready design.",services:["Graphic design","Prepress","Branding"]},
{id:"press",name:"Press Equipment East Africa",role:"Supplier",location:"Dar es Salaam, Tanzania",initials:"PE",description:"Production equipment and specialist maintenance.",services:["Machinery","Spare parts","Maintenance"]}];
export const initial:DemoState = {
company:{id:"me",name:"My workspace",role:"Printer",location:"Nairobi, Kenya",description:"Set up your business profile to preview the portal.",services:[],initials:"MW"},
posts:[
{id:"p1",author:"Precision Print Studio",role:"Printer",location:"Nairobi, Kenya",body:"A new run of premium retail packaging is ready for delivery. We have additional production capacity for carton packaging and commercial print this month.",kind:"Portfolio",likes:12,comments:["Great work on the finishing!"],time:"2 hours ago"},
{id:"p2",author:"Regional Paper Supply",role:"Supplier",location:"Nairobi, Kenya",body:"Coated art paper, kraft boards and duplex boards are available for wholesale enquiries. Connect with our team for material specifications.",kind:"Announcement",likes:7,comments:[],time:"4 hours ago"},
{id:"p3",author:"Kigali Label Works",role:"Printer",location:"Kigali, Rwanda",body:"Looking to establish trade printing relationships with label and packaging specialists across East Africa.",kind:"Update",likes:5,comments:[],time:"Yesterday"}],
opportunities:[
{id:"o1",title:"1,000 A5 paperback books",kind:"Print job",buyer:"Sample publishing buyer",location:"Nairobi, Kenya",specifications:"240 pages, black and white interior, full-colour cover, perfect binding. Include delivery and proofing in your quote.",quantity:"1,000 copies",deadline:"2027-01-20",budget:"150000",currency:"KES",status:"Open"},
{id:"o2",title:"Branded retail packaging",kind:"Tender",buyer:"Eastland Retail Group",location:"Kampala, Uganda",specifications:"Custom printed shopping bags. Provide material specifications, production schedule and references.",quantity:"20,000 bags",deadline:"2027-02-05",budget:"",currency:"UGX",status:"Open"},
{id:"o3",title:"Coated art paper wholesale",kind:"Supply request",buyer:"Precision Print Studio",location:"Nairobi, Kenya",specifications:"Quote 150 gsm and 250 gsm art paper. Specify pack sizes and available stock.",quantity:"500 reams",deadline:"2027-01-25",budget:"",currency:"KES",status:"Open"},
{id:"o4",title:"Label production partnership",kind:"Trade printing",buyer:"Kigali Label Works",location:"Kigali, Rwanda",specifications:"Confidential trade production for a label run. Include lead time and finishing capability.",quantity:"50,000 labels",deadline:"2027-02-10",budget:"",currency:"RWF",status:"Open"}],
bids:[],products:[
{id:"s1",supplier:"Regional Paper Supply",title:"Coated art paper",category:"Paper & substrates",location:"Nairobi, Kenya",description:"Wholesale sheets in multiple weights; enquire for availability."},
{id:"s2",supplier:"Press Equipment East Africa",title:"Commercial press maintenance",category:"Technical services",location:"Dar es Salaam, Tanzania",description:"Preventive servicing, spare parts and installation support."},
{id:"s3",supplier:"Regional Paper Supply",title:"Kraft and duplex boards",category:"Packaging materials",location:"Nairobi, Kenya",description:"Board stock for folding cartons, bags and packaging applications."}],saved:[],liked:[],following:[],messages:[]};
