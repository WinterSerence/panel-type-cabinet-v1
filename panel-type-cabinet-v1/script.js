/**
 * 板式柜体参数化设计辅助系统 V1.0
 * 核心逻辑脚本
 * 说明：包含参数校核、尺寸计算、结构预览、清单生成等功能
 */

// ========== 全局变量 ==========

// 默认参数值
const DEFAULT_PARAMS = {
    width: 800,      // 柜体宽度 (mm)
    height: 2000,    // 柜体高度 (mm)
    depth: 600,      // 柜体深度 (mm)
    thickness: 18,   // 板材厚度 (mm)
    shelves: 3,      // 层板数量
    doors: 2,        // 柜门数量
    drawers: 0       // 抽屉数量
};

// 参数合理范围
const PARAM_RANGES = {
    width: { min: 200, max: 3000, name: "柜体宽度" },
    height: { min: 300, max: 2800, name: "柜体高度" },
    depth: { min: 200, max: 800, name: "柜体深度" },
    thickness: { min: 8, max: 30, name: "板材厚度" },
    shelves: { min: 0, max: 20, name: "层板数量" },
    doors: { min: 0, max: 6, name: "柜门数量" },
    drawers: { min: 0, max: 10, name: "抽屉数量" }
};

// 当前参数
let currentParams = { ...DEFAULT_PARAMS };

// ========== 页面初始化 ==========

/**
 * 页面加载完成后初始化
 */
function init() {
    // 绑定按钮事件
    document.getElementById("btn-generate").addEventListener("click", handleGenerate);
    document.getElementById("btn-reset").addEventListener("click", handleReset);

    // 初始化画布
    clearCanvas();

    console.log("板式柜体参数化设计辅助系统 V1.0 已启动");
}

// ========== 参数获取与设置 ==========

/**
 * 从表单获取参数
 * @returns {Object} 参数对象
 */
function getParamsFromForm() {
    return {
        width: parseFloat(document.getElementById("width").value) || 0,
        height: parseFloat(document.getElementById("height").value) || 0,
        depth: parseFloat(document.getElementById("depth").value) || 0,
        thickness: parseFloat(document.getElementById("thickness").value) || 0,
        shelves: parseInt(document.getElementById("shelves").value) || 0,
        doors: parseInt(document.getElementById("doors").value) || 0,
        drawers: parseInt(document.getElementById("drawers").value) || 0
    };
}

/**
 * 设置表单参数值
 * @param {Object} params 参数对象
 */
function setFormValues(params) {
    document.getElementById("width").value = params.width;
    document.getElementById("height").value = params.height;
    document.getElementById("depth").value = params.depth;
    document.getElementById("thickness").value = params.thickness;
    document.getElementById("shelves").value = params.shelves;
    document.getElementById("doors").value = params.doors;
    document.getElementById("drawers").value = params.drawers;
}

// ========== 参数校核模块 ==========

/**
 * 参数合法性校核
 * @param {Object} params 参数对象
 * @returns {Object} 校核结果 { valid: boolean, messages: Array }
 */
function validateParams(params) {
    const messages = [];
    let valid = true;

    // 非空校验
    const requiredFields = ["width", "height", "depth", "thickness"];
    for (const field of requiredFields) {
        if (!params[field] || params[field] <= 0) {
            messages.push({
                type: "error",
                text: `${PARAM_RANGES[field].name}必须为正数`
            });
            valid = false;
        }
    }

    // 范围校验
    for (const [key, range] of Object.entries(PARAM_RANGES)) {
        const value = params[key];
        if (value && (value < range.min || value > range.max)) {
            messages.push({
                type: "warning",
                text: `${range.name}(${value})超出推荐范围(${range.min}-${range.max})，请确认是否正确`
            });
        }
    }

    // 配置冲突检测

    // 门数量检测：单扇门宽度建议不超过600mm
    if (params.doors > 0 && params.width / params.doors > 600) {
        messages.push({
            type: "warning",
            text: `单扇门宽度为${Math.round(params.width / params.doors)}mm，超过600mm建议增加门数量`
        });
    }

    // 门数量检测：单扇门宽度建议不小于300mm
    if (params.doors > 0 && params.width / params.doors < 300) {
        messages.push({
            type: "warning",
            text: `单扇门宽度为${Math.round(params.width / params.doors)}mm，小于300mm建议减少门数量`
        });
    }

    // 门数量为0时的提示
    if (params.doors === 0) {
        messages.push({
            type: "warning",
            text: `未配置柜门，将为开放式柜体`
        });
    }

    // 抽屉高度检测：抽屉总高度不应超过柜体高度的一半
    const drawerHeight = 150; // 假设标准抽屉高度150mm
    if (params.drawers > 0 && params.drawers * drawerHeight > params.height * 0.5) {
        messages.push({
            type: "warning",
            text: `抽屉数量较多，可能占用过多空间，请确认配置`
        });
    }

    // 层板与抽屉冲突检测
    if (params.shelves > 0 && params.drawers > 0) {
        messages.push({
            type: "warning",
            text: `同时配置层板和抽屉时，请注意空间分配`
        });
    }

    // 门与抽屉冲突检测
    if (params.doors > 0 && params.drawers > 0) {
        messages.push({
            type: "warning",
            text: `配置抽屉时柜门可能影响使用，建议使用抽屉面板或取消柜门`
        });
    }

    // 如果没有任何消息，添加成功提示
    if (messages.length === 0) {
        messages.push({
            type: "success",
            text: "参数校核通过，可以生成方案"
        });
    }

    return { valid, messages };
}

// ========== 尺寸计算模块 ==========

/**
 * 计算板件尺寸
 * @param {Object} params 参数对象
 * @returns {Array} 板件清单数组
 */
function calculateDimensions(params) {
    const { width, height, depth, thickness, shelves, doors, drawers } = params;
    const parts = [];

    // 1. 侧板：高度 × 深度，数量2块
    parts.push({
        name: "侧板",
        length: height,
        width: depth,
        count: 2,
        description: "柜体左右两侧立板"
    });

    // 2. 顶板：(宽度-2×板厚) × 深度，数量1块
    parts.push({
        name: "顶板",
        length: width - 2 * thickness,
        width: depth,
        count: 1,
        description: "柜体顶部横板"
    });

    // 3. 底板：(宽度-2×板厚) × 深度，数量1块
    parts.push({
        name: "底板",
        length: width - 2 * thickness,
        width: depth,
        count: 1,
        description: "柜体底部横板"
    });

    // 4. 背板：宽度 × 高度，数量1块
    parts.push({
        name: "背板",
        length: width,
        width: height,
        count: 1,
        description: "柜体背面板材"
    });

    // 5. 层板：(宽度-2×板厚) × 深度，数量由用户输入
    if (shelves > 0) {
        parts.push({
            name: "层板",
            length: width - 2 * thickness,
            width: depth,
            count: shelves,
            description: `内部分隔板材，共${shelves}块`
        });
    }

    // 6. 门板：根据门数量均分计算
    if (doors > 0) {
        const doorWidth = width / doors;
        const doorHeight = height;

        parts.push({
            name: "门板",
            length: doorHeight,
            width: doorWidth,
            count: doors,
            description: `单扇门尺寸，共${doors}扇`
        });
    }

    // 7. 抽屉相关板件
    if (drawers > 0) {
        const drawerHeight = 150; // 标准抽屉高度
        const drawerDepth = Math.max(100, depth - 50); // 抽屉深度比柜体浅，最小100mm
        const drawerCols = Math.max(1, Math.ceil(Math.sqrt(drawers)));
        const drawerPanelWidth = Math.max(100, width / drawerCols - 10);
        const drawerBottomWidth = Math.max(100, width / drawerCols - 30);

        // 抽屉面板
        parts.push({
            name: "抽屉面板",
            length: drawerPanelWidth,
            width: drawerHeight,
            count: drawers,
            description: `抽屉前面板，共${drawers}个`
        });

        // 抽屉侧板
        parts.push({
            name: "抽屉侧板",
            length: drawerDepth,
            width: drawerHeight,
            count: drawers * 2,
            description: `抽屉左右侧板，每抽屉2块`
        });

        // 抽屉底板
        parts.push({
            name: "抽屉底板",
            length: drawerDepth,
            width: drawerBottomWidth,
            count: drawers,
            description: `抽屉底部板材，共${drawers}块`
        });
    }

    return parts;
}

// ========== 结构预览模块 ==========

/**
 * 绘制柜体结构预览
 * @param {Object} params 参数对象
 */
function drawPreview(params) {
    const canvas = document.getElementById("preview-canvas");
    const ctx = canvas.getContext("2d");

    // 清空画布
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const { width, height, depth, thickness, shelves, doors, drawers } = params;

    // 计算缩放比例
    const maxWidth = canvas.width - 60;
    const maxHeight = canvas.height - 60;
    const scaleX = maxWidth / width;
    const scaleY = maxHeight / height;
    const scale = Math.min(scaleX, scaleY);

    // 计算绘制尺寸
    const drawWidth = width * scale;
    const drawHeight = height * scale;
    const drawThickness = thickness * scale;

    // 计算偏移量使图形居中
    const offsetX = (canvas.width - drawWidth) / 2;
    const offsetY = (canvas.height - drawHeight) / 2;

    // 绘制背景
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 绘制柜体外框（侧板）
    ctx.strokeStyle = "#2c3e50";
    ctx.lineWidth = 2;
    ctx.strokeRect(offsetX, offsetY, drawWidth, drawHeight);

    // 绘制侧板厚度示意
    ctx.fillStyle = "#ecf0f1";
    ctx.fillRect(offsetX, offsetY, drawThickness, drawHeight);
    ctx.fillRect(offsetX + drawWidth - drawThickness, offsetY, drawThickness, drawHeight);

    // 绘制顶板和底板
    ctx.fillRect(offsetX, offsetY, drawWidth, drawThickness);
    ctx.fillRect(offsetX, offsetY + drawHeight - drawThickness, drawWidth, drawThickness);

    // 绘制背板（用浅色表示）
    ctx.fillStyle = "rgba(189, 195, 199, 0.3)";
    ctx.fillRect(offsetX + drawThickness, offsetY + drawThickness, drawWidth - 2 * drawThickness, drawHeight - 2 * drawThickness);

    // 绘制层板
    if (shelves > 0) {
        ctx.strokeStyle = "#3498db";
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 3]);

        const shelfSpacing = (drawHeight - 2 * drawThickness) / (shelves + 1);
        for (let i = 1; i <= shelves; i++) {
            const y = offsetY + drawThickness + shelfSpacing * i;
            ctx.beginPath();
            ctx.moveTo(offsetX + drawThickness, y);
            ctx.lineTo(offsetX + drawWidth - drawThickness, y);
            ctx.stroke();
        }
        ctx.setLineDash([]);
    }

    // 绘制门板分隔线
    if (doors > 1) {
        ctx.strokeStyle = "#27ae60";
        ctx.lineWidth = 2;
        ctx.setLineDash([]);

        const doorWidth = drawWidth / doors;
        for (let i = 1; i < doors; i++) {
            const x = offsetX + doorWidth * i;
            ctx.beginPath();
            ctx.moveTo(x, offsetY);
            ctx.lineTo(x, offsetY + drawHeight);
            ctx.stroke();
        }
    }

    // 绘制抽屉区域
    if (drawers > 0) {
        ctx.strokeStyle = "#e74c3c";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);

        const drawerHeight = 150 * scale;
        const totalDrawerHeight = Math.min(drawers * drawerHeight, drawHeight * 0.4);
        const singleDrawerHeight = totalDrawerHeight / drawers;

        for (let i = 0; i < drawers; i++) {
            const y = offsetY + drawHeight - drawThickness - totalDrawerHeight + singleDrawerHeight * i;
            ctx.strokeRect(offsetX + drawThickness + 5, y, drawWidth - 2 * drawThickness - 10, singleDrawerHeight);
        }
        ctx.setLineDash([]);
    }

    // 绘制尺寸标注
    ctx.fillStyle = "#2c3e50";
    ctx.font = "12px Microsoft YaHei";
    ctx.textAlign = "center";

    // 宽度标注
    ctx.fillText(`宽: ${width}mm`, offsetX + drawWidth / 2, offsetY + drawHeight + 20);

    // 高度标注
    ctx.save();
    ctx.translate(offsetX - 20, offsetY + drawHeight / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(`高: ${height}mm`, 0, 0);
    ctx.restore();

    // 绘制图例
    drawLegend(ctx, shelves, doors, drawers);
}

/**
 * 绘制图例
 * @param {CanvasRenderingContext2D} ctx 画布上下文
 * @param {number} shelves 层板数量
 * @param {number} doors 门数量
 * @param {number} drawers 抽屉数量
 */
function drawLegend(ctx, shelves, doors, drawers) {
    const legendX = 10;
    let legendY = 20;
    const lineHeight = 16;

    ctx.font = "11px Microsoft YaHei";
    ctx.textAlign = "left";

    // 层板图例
    if (shelves > 0) {
        ctx.strokeStyle = "#3498db";
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        ctx.moveTo(legendX, legendY);
        ctx.lineTo(legendX + 20, legendY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#3498db";
        ctx.fillText("层板", legendX + 25, legendY + 4);
        legendY += lineHeight;
    }

    // 门板图例
    if (doors > 0) {
        ctx.strokeStyle = "#27ae60";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(legendX, legendY);
        ctx.lineTo(legendX + 20, legendY);
        ctx.stroke();
        ctx.fillStyle = "#27ae60";
        ctx.fillText("门板分隔", legendX + 25, legendY + 4);
        legendY += lineHeight;
    }

    // 抽屉图例
    if (drawers > 0) {
        ctx.strokeStyle = "#e74c3c";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(legendX, legendY);
        ctx.lineTo(legendX + 20, legendY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#e74c3c";
        ctx.fillText("抽屉区域", legendX + 25, legendY + 4);
    }
}

/**
 * 清空画布
 */
function clearCanvas() {
    const canvas = document.getElementById("preview-canvas");
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 绘制提示文字
    ctx.fillStyle = "#ccc";
    ctx.font = "14px Microsoft YaHei";
    ctx.textAlign = "center";
    ctx.fillText("请输入参数后生成方案", canvas.width / 2, canvas.height / 2);
}

// ========== 校核提示模块 ==========

/**
 * 显示校核提示信息
 * @param {Array} messages 消息数组
 */
function showMessages(messages) {
    const container = document.getElementById("message-content");
    container.innerHTML = "";

    const ul = document.createElement("ul");
    messages.forEach(msg => {
        const li = document.createElement("li");
        li.className = msg.type;
        li.textContent = msg.text;
        ul.appendChild(li);
    });
    container.appendChild(ul);
}

/**
 * 清空校核提示
 */
function clearMessages() {
    const container = document.getElementById("message-content");
    container.innerHTML = '<p class="empty-message">请输入参数后点击"生成方案"进行校核计算</p>';
}

// ========== 板件清单模块 ==========

/**
 * 显示板件清单
 * @param {Array} parts 板件数组
 */
function showPartsList(parts) {
    const tbody = document.getElementById("parts-tbody");
    const tfoot = document.getElementById("parts-tfoot");
    tbody.innerHTML = "";

    // 计算总数量
    let totalCount = 0;
    parts.forEach((part, index) => {
        totalCount += part.count;
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${index + 1}</td>
            <td>${part.name}</td>
            <td>${Math.round(part.length)}</td>
            <td>${Math.round(part.width)}</td>
            <td>${part.count}</td>
            <td>${part.description}</td>
        `;
        tbody.appendChild(tr);
    });

    // 显示汇总信息
    document.getElementById("total-count").textContent = totalCount;
    document.getElementById("total-types").textContent = `共 ${parts.length} 种板件`;
    tfoot.classList.remove("hidden");
}

/**
 * 清空板件清单
 */
function clearPartsList() {
    const tbody = document.getElementById("parts-tbody");
    const tfoot = document.getElementById("parts-tfoot");
    tbody.innerHTML = '<tr class="empty-row"><td colspan="6">暂无数据，请先生成方案</td></tr>';
    tfoot.classList.add("hidden");
}

// ========== 事件处理 ==========

/**
 * 生成方案按钮点击处理
 */
function handleGenerate() {
    // 获取参数
    currentParams = getParamsFromForm();

    // 参数校核
    const validation = validateParams(currentParams);
    showMessages(validation.messages);

    // 如果校核失败（存在错误），不继续执行
    if (!validation.valid) {
        clearCanvas();
        clearPartsList();
        return;
    }

    // 计算板件尺寸
    const parts = calculateDimensions(currentParams);

    // 显示板件清单
    showPartsList(parts);

    // 绘制结构预览
    drawPreview(currentParams);
}

/**
 * 重置参数按钮点击处理
 */
function handleReset() {
    // 恢复默认值
    currentParams = { ...DEFAULT_PARAMS };
    setFormValues(currentParams);

    // 清空显示
    clearCanvas();
    clearMessages();
    clearPartsList();
}

// ========== 页面加载完成后初始化 ==========
document.addEventListener("DOMContentLoaded", init);
