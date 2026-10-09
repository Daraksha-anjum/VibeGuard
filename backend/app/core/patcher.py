from pathlib import Path
from app.models import Finding, Patch
from app.config import settings
from app.db import engine
from sqlmodel import Session

IDOR_DIFF_SAMPLE = """--- a/server.js
+++ b/server.js
@@ -154,6 +154,10 @@
       if (!note) {
         return sendJson(res, 404, { error: 'Note not found' });
       }
+
+      // SECURE FIX: Enforce object ownership check
+      if (note.owner_id !== userSession.userId) {
+        return sendJson(res, 403, { error: 'Forbidden: You do not have permission to view this note.' });
+      }
 
       return sendJson(res, 200, {
"""

class Patcher:
    """
    Manages deterministic known-good patches.
    Guarantees that modifications only occur inside demo-target/working/,
    preserving the canonical vulnerable baseline demo-target/vulnerable/ immutably.
    """

    @classmethod
    def get_proposed_patch(cls, finding: Finding) -> str:
        if finding.rule_id == "ROUTE-IDOR-CANDIDATE":
            return IDOR_DIFF_SAMPLE
        return f"// Recommended fix for {finding.rule_id}\n// Enforce strict authorization checks at {finding.location}"

    @classmethod
    def apply_patch(cls, finding: Finding) -> tuple[bool, str, Patch]:
        working_server_js = settings.DEMO_WORKING_DIR / "server.js"
        if not working_server_js.exists():
            return False, f"Working directory file not found: {working_server_js}", None

        content = working_server_js.read_text(encoding="utf-8")

        # Check if already patched
        if "if (note.owner_id !== userSession.userId)" in content:
            # Patch already present
            with Session(engine) as session:
                patch_record = Patch(
                    finding_id=finding.id or 0,
                    diff=IDOR_DIFF_SAMPLE,
                    applied=True
                )
                session.add(patch_record)
                session.commit()
                session.refresh(patch_record)
            return True, "Patch is already applied to working server.", patch_record

        # Look for the vulnerable insertion point
        target_marker = "const note = db.prepare('SELECT * FROM notes WHERE id = ?').get(noteId);"
        if target_marker not in content:
            return False, "Could not locate target injection point in server.js", None

        secure_check = """
      if (!note) {
        return sendJson(res, 404, { error: 'Note not found' });
      }

      // SECURE FIX: Enforce object ownership check
      if (note.owner_id !== userSession.userId) {
        return sendJson(res, 403, { error: 'Forbidden: You do not have permission to view this note.' });
      }"""

        old_block = """      if (!note) {
        return sendJson(res, 404, { error: 'Note not found' });
      }"""

        if old_block in content:
            new_content = content.replace(old_block, secure_check, 1)
        else:
            new_content = content.replace(target_marker, target_marker + secure_check, 1)

        working_server_js.write_text(new_content, encoding="utf-8")

        with Session(engine) as session:
            patch_record = Patch(
                finding_id=finding.id or 0,
                diff=IDOR_DIFF_SAMPLE,
                applied=True
            )
            session.add(patch_record)
            session.commit()
            session.refresh(patch_record)

        return True, "Successfully applied authorization check patch to working demo target.", patch_record
