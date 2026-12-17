// Species catalog: gameplay values are fictional. Epoch labels are approximate.
export const CATALOG = {
rex:['Tiranosaurio Rex','Carnívoro','Cretácico','rex','#ff5252',1.3,13,'Rugido feroz'],
raptor:['Velocirraptor','Carnívoro','Cretácico','raptor','#e6c752',1,16,'Ataque veloz'],
spino:['Spinosaurus','Carnívoro','Cretácico','spino','#448a9c',1.3,12,'Mordisco'],
carno:['Carnotaurus','Carnívoro','Cretácico','rex','#b75b45',1.2,15,'Carrera explosiva'],
allo:['Allosaurus','Carnívoro','Jurásico','rex','#95704a',1.3,13,'Zarpazo'],
giga:['Giganotosaurus','Carnívoro','Cretácico','rex','#5d7766',1.5,11,'Mordida potente'],
dilo:['Dilophosaurus','Carnívoro','Jurásico','dilo','#b8ac52',1.05,15,'Embestida veloz'],
cerato:['Ceratosaurus','Carnívoro','Jurásico','cerato','#a66348',1.2,13,'Carga'],
trike:['Triceratops','Herbívoro','Cretácico','trike','#42708f',1.5,10.5,'Embestida'],
anky:['Ankylosaurus','Herbívoro','Cretácico','anky','#8d7956',1.45,9,'Golpe de cola'],
brachio:['Brachiosaurus','Herbívoro','Jurásico','brachio','#679c57',1.6,9.5,'Pisotón'],
stego:['Stegosaurus','Herbívoro','Jurásico','stego','#9e8849',1.45,9.5,'Cola espinosa'],
diplo:['Diplodocus','Herbívoro','Jurásico','brachio','#7d9981',1.5,11,'Latigazo'],
para:['Parasaurolophus','Herbívoro','Cretácico','para','#bc8860',1.2,12,'Llamada'],
pachy:['Pachycephalosaurus','Herbívoro','Cretácico','pachy','#8675a6',1.1,14,'Cabezazo'],
iguano:['Iguanodon','Herbívoro','Cretácico','raptor','#91a85d',1.2,12,'Defensa'],
ptera:['Pteranodon','Volador','Cretácico','flyer','#c08fbc',1.05,15,'Picada'],
quetz:['Quetzalcoatlus','Volador','Cretácico','flyer','#b3b099',1.45,13,'Picada pesada'],
rhampho:['Rhamphorhynchus','Volador','Jurásico','flyer','#7c9dbd',.9,16,'Vuelo rápido'],
dimor:['Dimorphodon','Volador','Jurásico','flyer','#b87e71',.95,15,'Picada'],
mosa:['Mosasaurus','Acuático','Cretácico','marine','#427f9d',1.5,15,'Mordida marina'],
plesio:['Plesiosaurus','Acuático','Jurásico','plesio','#688fa4',1.3,12,'Ataque marino'],
ichthyo:['Ichthyosaurus','Acuático','Jurásico','marine','#529eaa',1.05,17,'Aceleración'],
lio:['Liopleurodon','Acuático','Jurásico','marine','#4b617a',1.5,13,'Mordida marina'],
krono:['Kronosaurus','Acuático','Cretácico','marine','#668584',1.55,12,'Carga marina']
};
export const HERBIVORES=Object.keys(CATALOG).filter(k=>CATALOG[k][1]==='Herbívoro');
export const SPECIES_KEYS=Object.keys(CATALOG);
export const AQUATIC=Object.keys(CATALOG).filter(k=>CATALOG[k][1]==='Acuático');
export const FLYING=Object.keys(CATALOG).filter(k=>CATALOG[k][1]==='Volador');
export function seeded(seed){let x=seed>>>0;return()=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return x/4294967296}}
