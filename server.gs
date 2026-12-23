// Google Apps Script: společné fotky (složka na tvém Disku) a hlasy. NENAHRÁVEJ na GitHub.
const HESLO = "mokrakunda";

function folder() {
  const it = DriveApp.getFoldersByName("Seba Crib fotky");
  return it.hasNext() ? it.next() : DriveApp.createFolder("Seba Crib fotky");
}
const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  if (d.pw !== HESLO) return out({err:"heslo"});
  if (d.a === "add") {
    if (d.data.length > 4e6) return out({err:"velké"});
    folder().createFile(Utilities.newBlob(Utilities.base64Decode(d.data), "image/jpeg", Date.now() + ".jpg"));
    return out({ok:true});
  }
  if (d.a === "list") {
    const it = folder().getFiles(), all = [];
    while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) all.push([f.getDateCreated().getTime(), f.getId()]); }
    return out({ids:all.sort((a, b) => b[0] - a[0]).map(x => x[1])});
  }
  if (d.a === "get") {
    const f = DriveApp.getFileById(d.id), p = f.getParents();
    // jen soubory ze složky galerie, nic jiného z Disku
    if (!p.hasNext() || p.next().getId() !== folder().getId()) return out({err:"nic"});
    return out({data:Utilities.base64Encode(f.getBlob().getBytes())});
  }
  if (d.a === "zapis") {
    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    const it = DriveApp.getFilesByName("seba-crib-zapis.json");
    const file = it.hasNext() ? it.next() : DriveApp.createFile("seba-crib-zapis.json", "[]");
    let list = JSON.parse(file.getBlob().getDataAsString() || "[]");
    const z = d.z || {};
    const obsazeno = z.typ === "rez" && list.some(x => x.typ === "rez" && x.misto === z.misto && x.datum === z.datum);
    if (d.op === "add" && !obsazeno) {
      if (z.typ === "profil") list = list.filter(x => !(x.typ === "profil" && x.jmeno === z.jmeno));
      list.push(z);
    }
    if (d.op === "del") list = list.filter(x => x.id !== z.id);
    if (d.op !== "get") file.setContent(JSON.stringify(list));
    lock.releaseLock();
    return out({list, obsazeno});
  }
  if (d.a === "vote") {
    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    const props = PropertiesService.getScriptProperties(), key = "v_" + d.kolo;
    const votes = JSON.parse(props.getProperty(key) || "{}");
    if (d.jmeno) { votes[d.jmeno] = d.volby; props.setProperty(key, JSON.stringify(votes)); }
    lock.releaseLock();
    return out({votes});
  }
  return out({err:"?"});
}
