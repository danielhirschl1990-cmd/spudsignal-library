/* Pipeline tab: dated next steps in 2027 and 2028, picked by hand from the status lines of the
   active projects on the live map (map/testlayers.js). Each entry quotes the map's wording (q).
   The page hides an entry when the project is no longer active, when its status line no longer
   contains the quote, or when the month in u has passed; the site check then warns.
   Only dates the map already carries, no estimates.
   k: drill = drilling start, heat = heat start or commissioning. w: short label shown, keeps the
   source's qualifiers. o sorts within the year. u: last month the entry stays (YYYY-MM). */
window.SS_PIPE=[
{"id":"NW-P01","k":"drill","y":2027,"o":1,"u":"2027-03","w":"Q1 2027","q":"exploration well planned to start in Q1 2027"},
{"id":"OR-P04","k":"drill","y":2027,"o":3,"u":"2027-12","w":"2nd half of 2027","q":"drilling is planned in the second half of 2027"},
{"id":"OR-P09","k":"drill","y":2027,"o":4,"u":"2027-12","w":"Autumn 2027 at the earliest","q":"drilling from autumn 2027 at the earliest"},
{"id":"BY-P07","k":"drill","y":2027,"o":5,"u":"2027-12","w":"Q4 2027","q":"first well Q4 2027 planned"},
{"id":"BY-P14","k":"drill","y":2027,"o":5,"u":"2027-12","w":"Q4 2027","q":"first well Q4 2027"},
{"id":"BE-P01","k":"drill","y":2028,"o":1,"u":"2028-06","w":"From early 2028","q":"Drilling is planned from early 2028"},
{"id":"NW-P02","k":"drill","y":2028,"o":2,"u":"2028-06","w":"From March 2028, subject to permits","q":"drilling planned from March 2028 subject to permits"},
{"id":"NW-P04","k":"drill","y":2028,"o":9,"u":"2028-12","w":"2028 (year only)","q":"drilling planned for 2028"},
{"id":"BB-P02","k":"heat","y":2027,"o":2,"u":"2027-12","w":"May 2027","q":"heat pumps in service from May 2027 and continuous operation in autumn 2027"},
{"id":"BY-P02","k":"heat","y":2027,"o":3,"u":"2027-12","w":"By the 2027 heating season","q":"commercial heat by the 2027 heating season at the latest"},
{"id":"BY-P04","k":"heat","y":2028,"o":9,"u":"2028-12","w":"2028 (year only)","q":"commissioning planned for 2028"}
];
/* Active projects whose status mentions 2027 or 2028 but are left out on purpose, with the reason.
   The site check warns about any other active project that mentions 2027 or 2028. */
window.SS_PIPE_SKIP={
"NW-P03":"2027 is the term of a drilling supervision contract; the site is not fixed yet",
"BY-P11":"planned for 2028/2029, not clear which step",
"BY-P16":"2027 is when site study results are expected",
"RP-P01":"2027 is when seismic results are expected and a site search starts",
"HB-P01":"project start 2027, not a drilling or heat date",
"TH-P01":"2027 is when seismic results are due",
"CH-P02":"2027 is when a government decision is expected",
"BB-P01":"wells to be drilled by 2027, drilling already under way",
"PL-P01":"2027 is when the well is to be completed",
"PL-P03":"2027 is when the research work is to be completed",
"PL-P21":"2027 is when the well is to be completed under the contract"
};
