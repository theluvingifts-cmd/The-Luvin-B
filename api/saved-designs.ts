// Lưu mẫu khách thiết kế và chia sẻ cho shop tư vấn. Không tạo đơn, không giữ hàng, không thanh toán.
import { connectFirebase } from '../server/savedDesigns/firebase.js';
import { createSavedDesignHandler, type Backend } from '../server/savedDesigns/http.js';
import { createSavedDesignService } from '../server/savedDesigns/service.js';

let backend: Backend | undefined;

export default createSavedDesignHandler(() => {
    if (!backend) {
        const { store, files, verifyStaff, ...sources } = connectFirebase();
        backend = { service: createSavedDesignService(store, files, sources), verifyStaff };
    }
    return backend;
});
